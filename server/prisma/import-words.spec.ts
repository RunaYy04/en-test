import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import dotenv from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../libs/shared/src/generated/prisma/client';
import { importWords } from './import-words';

const header = 'word,phonetic,definition,translation,pos,collins,oxford,tag,bnc,frq,exchange,detail,audio\r\n';

test('dictionary import preserves CSV text, skips repeats and rolls back failed batches', async (t) => {
  dotenv.config({ quiet: true });
  assert.ok(process.env.DATABASE_URL, 'A local DATABASE_URL is required.');
  const schema = `word_import_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      options: `-c search_path=${schema}`,
    }, { schema }),
  });
  const directory = await mkdtemp(path.join(os.tmpdir(), 'english-word-import-'));
  t.after(async () => {
    await prisma.$disconnect();
    await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin.$disconnect();
    await rm(directory, { recursive: true, force: true });
  });
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  await admin.$executeRawUnsafe(
    `CREATE TABLE "${schema}"."WordBook" (LIKE "public"."WordBook" INCLUDING ALL)`,
  );

  const validFile = path.join(directory, 'valid.csv');
  await writeFile(validFile, Buffer.concat([
    Buffer.from(header + 'apple,phonetic,,"'),
    Buffer.from('c6bbb9fb2c202222cae922220a7365636f6e64206c696e652081308535', 'hex'),
    Buffer.from('",,,,"zk gk",0,0,,,\r\nbook,,,,,,,"cet4 ielts",0,0,,,\r\n'),
  ]));

  await t.test('GB18030, escaped quotes, embedded newlines and exam flags are preserved', async () => {
    assert.deepEqual(await importWords(prisma, validFile), { inserted: 2, existing: 0 });
    const apple = await prisma.wordBook.findFirstOrThrow({ where: { word: 'apple' } });
    assert.equal(apple.translation, '\u82f9\u679c, "\u4e66"\nsecond line \u00b2');
    assert.equal(apple.gk, true);
    assert.equal(apple.zk, true);
    assert.equal(apple.cet4, false);
    const book = await prisma.wordBook.findFirstOrThrow({ where: { word: 'book' } });
    assert.equal(book.cet4, true);
    assert.equal(book.ielts, true);
    assert.equal(book.phonetic, null);
  });

  await t.test('a repeated import retains the same records and IDs', async () => {
    const before = await prisma.wordBook.findMany({ orderBy: { word: 'asc' } });
    assert.deepEqual(await importWords(prisma, validFile), { inserted: 0, existing: 2 });
    assert.deepEqual(await prisma.wordBook.findMany({ orderBy: { word: 'asc' } }), before);
  });
  await prisma.wordBook.deleteMany();

  await t.test('an invalid record after a written batch rolls the whole import back', async () => {
    const badFile = path.join(directory, 'bad.csv');
    const records = Array.from({ length: 1000 }, (_, index) => `word-${index},,,,,,,,0,0,,,`);
    await writeFile(badFile, header + records.join('\r\n') + '\r\n,,,,,,,,0,0,,,\r\n');
    let processed = 0;
    await assert.rejects(importWords(prisma, badFile, (count) => { processed = count; }), /empty word/);
    assert.equal(processed, 1000);
    assert.equal(await prisma.wordBook.count(), 0);
  });

  await t.test('invalid encoding and duplicate source words fail without partial data', async () => {
    const badEncoding = path.join(directory, 'bad-encoding.csv');
    await writeFile(badEncoding, Buffer.concat([Buffer.from(header + 'word,,,'), Buffer.from([0xff])]));
    await assert.rejects(importWords(prisma, badEncoding), /encoded data|encoding/i);
    const duplicates = path.join(directory, 'duplicates.csv');
    await writeFile(duplicates, header + 'same,,,,,,,,0,0,,,\r\nsame,,,,,,,,0,0,,,\r\n');
    await assert.rejects(importWords(prisma, duplicates), /duplicate word/);
    assert.equal(await prisma.wordBook.count(), 0);
  });
});

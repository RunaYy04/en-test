import { createReadStream } from 'node:fs';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { parse } from 'csv-parse';
import dotenv from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../libs/shared/src/generated/prisma/client';

const columns = [
  'word', 'phonetic', 'definition', 'translation', 'pos', 'collins',
  'oxford', 'tag', 'bnc', 'frq', 'exchange',
] as const;
const tags = ['zk', 'gk', 'cet4', 'cet6', 'ky', 'toefl', 'ielts', 'gre'] as const;
const batchSize = 1000;

async function* decodeCsv(filePath: string) {
  const decoder = new TextDecoder('gb18030', { fatal: true });
  for await (const chunk of createReadStream(filePath)) {
    yield decoder.decode(chunk as Buffer, { stream: true });
  }
  yield decoder.decode();
}

export async function* readWords(filePath: string): AsyncGenerator<Prisma.WordBookCreateManyInput> {
  const parser = parse({
    bom: true,
    skip_empty_lines: true,
    columns(headers: string[]) {
      const missing = columns.filter((column) => !headers.includes(column));
      if (missing.length || new Set(headers).size !== headers.length) {
        throw new Error(`Invalid CSV headers. Missing columns: ${missing.join(', ') || 'none'}.`);
      }
      return headers;
    },
  });
  const source = Readable.from(decodeCsv(filePath));
  source.on('error', (error) => parser.destroy(error));
  source.pipe(parser);
  const seen = new Set<string>();

  try {
    for await (const record of parser) {
      const row = record as Record<string, string>;
      if (!row.word.trim()) throw new Error('CSV contains an empty word.');
      if (seen.has(row.word)) throw new Error(`CSV contains a duplicate word: ${row.word}`);
      seen.add(row.word);
      const wordTags = new Set(row.tag.split(/\s+/).filter(Boolean));
      const flags = Object.fromEntries(tags.map((tag) => [tag, wordTags.has(tag)]));
      yield {
        word: row.word,
        phonetic: row.phonetic || null,
        definition: row.definition || null,
        translation: row.translation || null,
        pos: row.pos || null,
        collins: row.collins || null,
        oxford: row.oxford || null,
        tag: row.tag || null,
        bnc: row.bnc || null,
        frq: row.frq || null,
        exchange: row.exchange || null,
        ...flags,
      };
    }
  } finally {
    source.destroy();
    parser.destroy();
  }
}

export async function importWords(
  prisma: PrismaClient,
  filePath: string,
  progress: (count: number) => void = () => {},
) {
  await access(filePath);
  return prisma.$transaction(async (tx) => {
    // Serialize imports while allowing the application to read the dictionary.
    await tx.$executeRaw`LOCK TABLE "WordBook" IN SHARE ROW EXCLUSIVE MODE`;
    const existing = await tx.wordBook.count();
    if (existing) return { inserted: 0, existing };

    let batch: Prisma.WordBookCreateManyInput[] = [];
    let inserted = 0;
    for await (const word of readWords(filePath)) {
      batch.push(word);
      if (batch.length === batchSize) {
        const result = await tx.wordBook.createMany({ data: batch });
        inserted += result.count;
        batch = [];
        if (inserted === batchSize || inserted % 50000 === 0) progress(inserted);
      }
    }
    if (batch.length) {
      const result = await tx.wordBook.createMany({ data: batch });
      inserted += result.count;
    }
    if (!inserted) throw new Error('CSV contains no word records.');
    return { inserted, existing: 0 };
  }, { maxWait: 10000, timeout: 30 * 60 * 1000 });
}

async function main() {
  const [filePath] = process.argv.slice(2);
  if (!filePath) throw new Error('Usage: pnpm run db:import-words "/path/to/ecdict.csv"');
  dotenv.config({ quiet: true });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is missing from server/.env.');
  const url = new URL(connectionString);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('This command imports into a local development database only.');
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    console.log('Importing GB18030 dictionary into the local WordBook table...');
    const result = await importWords(prisma, path.resolve(filePath), (count) => {
      console.log(`Processed ${count.toLocaleString()} words; waiting for the final commit.`);
    });
    if (result.existing) {
      console.log(`WordBook already contains ${result.existing.toLocaleString()} words. Import skipped.`);
    } else {
      console.log(`Committed ${result.inserted.toLocaleString()} words.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(process.env.DATABASE_URL ? message.replaceAll(process.env.DATABASE_URL, '[REDACTED]') : message);
    process.exitCode = 1;
  });
}

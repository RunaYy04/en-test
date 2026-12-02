<template>
    <canvas ref="hologramRef">//ref="xxx"是一种属性,可以在js中用xxx.value获取DOM元素

    </canvas>
</template>

<script setup lang="ts">
import * as THREE from 'three'
import { useTemplateRef, onMounted } from 'vue';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js' //gltf模型加载器
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'//轨道控制器 允许鼠标 拖拽,缩放,旋转


const hologramRef = useTemplateRef<HTMLCanvasElement>('hologramRef');//用useTemplateRef相比ref,前面的变量名可以和<标签>中不一样,名字定义在后面的括号里
const initThree = () => {
    //创建场景 -> 网格(几何+材质) + 相机 + 渲染器 + 灯光(可选)
    //网格(几何+材质) = 模型,这里用模型

    //材质
    const secne = new THREE.Scene()
    //动画混合器
    let mixer:THREE.AnimationMixer | null = null
    const clock = new THREE.Clock()//时钟,用来计算动画时间
    //相机
    const camera = new THREE.PerspectiveCamera(75, 500 / 250, 0.1, 1000)
    camera.position.set(0,0,10)
    //创建模型加载器
    const loder = new GLTFLoader()
    loder.load('/models/hologram/scene.gltf', (gltf) => {

        secne.add(gltf.scene) //把加载的模型添加到场景中
        gltf.scene.scale.set(4,4,4) //缩放模型
        if(gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(gltf.scene) //创建动画混合器
            gltf.animations.forEach((clip) => {
                const action = mixer!.clipAction(clip) //创建动画动作
                action.play() //播放动画
            })
        }
    })
    //环境光
    const ambientLight = new THREE.AmbientLight(0xffffff, 1)
    secne.add(ambientLight)
    //平行光
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2)
    directionalLight.position.set(5,10,7.5)
    secne.add(directionalLight)
    //创建渲染器
    const renderer = new THREE.WebGLRenderer({
        canvas: hologramRef.value!,
        antialias:true,//抗锯齿
        alpha:true,//透明背景
        precision:'highp',//高精度
        powerPreference:'high-performance'//高性能
    })
    renderer.setSize(500,250) //设置渲染器大小
    const controls = new OrbitControls(camera, renderer.domElement)//创建轨道控制器
    const animate = () => {
        requestAnimationFrame(animate)
        const delta = clock.getDelta()//获取时间增量
        if(mixer) {
            mixer.update(delta)//更新动画混合器
        }
        secne.rotation.y += 0.002//旋转场景
        controls.update()//更新控制器
        renderer.render(secne, camera)//渲染场景和相机
    }
    animate()//开始动画循环
}

onMounted(() => {
    initThree()
})







</script>

<style scoped></style>

import React,{useRef,useEffect} from 'react'
import {motion} from 'framer-motion'
import {Wifi,Eye,EyeOff} from 'lucide-react'
import * as THREE from 'three'

function Sculpture(){
 const ref=useRef()
 useEffect(()=>{
  let r
  try{r=new THREE.WebGLRenderer({canvas:ref.current,alpha:true,antialias:true})}catch{return}
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,50)
  camera.position.z=7
  r.setSize(500,500,false)
  const group=new THREE.Group()
  scene.add(group)
  const geo=new THREE.TorusGeometry(1.27,.018,6,100)
  for(let i=0;i<55;i++){
   const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(.42+i*.0038,.81,.62),metalness:.35,roughness:.32}))
   const a=i*Math.PI*2/55
   m.rotation.set(.7*Math.sin(a),.8*Math.cos(a),a)
   m.position.set(.58*Math.cos(a),.58*Math.sin(a),.35*Math.sin(2*a))
   group.add(m)
  }
  const light=new THREE.DirectionalLight(0xffffff,3.1)
  light.position.set(3,4,5)
  scene.add(light,new THREE.AmbientLight(0xa2d4ff,1.55))
  const draw=t=>{group.rotation.set(.45,t*.00025,.8+t*.00012);r.render(scene,camera)}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)draw(2000)
  else r.setAnimationLoop(draw)
  return ()=>{r.setAnimationLoop(null);geo.dispose();group.children.forEach(m=>m.material.dispose());r.dispose()}
 },[])
 return <canvas ref={ref} className="sculpture" aria-hidden="true"/>
}
export default function Card({me,balance,hidden,toggle}){
 return <div style={{perspective:900}}><motion.div className="card" whileHover={{rotateY:-5,rotateX:4}} transition={{type:'spring',stiffness:140}}>
 <Sculpture/><div className="flex gap-3 items-center">Available balance<button className="icon" aria-label="Toggle balance" onClick={toggle}>{hidden?<EyeOff/>:<Eye/>}</button></div>
 <div className="money">{hidden?'••••••':balance}</div><div className="flex gap-3 items-center"><div className="chip"/><Wifi style={{transform:'rotate(90deg)'}}/></div>
 <div className="between mt-5"><b>{me.handle}@orbit</b><strong>VIRTUAL</strong></div></motion.div></div>
}

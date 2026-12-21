// All dimensions and positions are local metres. The feet touch y = 0.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function surface(id, height, width, depth) {
  return {id, type:'support', position:[0,height,0], normal:[0,1,0], usableXZ:[width,depth]};
}
const designs = [
  {
    id:'furniture_dining_table_01', name:'餐桌', category:'furniture', role:'table',
    aliases:['饭桌','长餐桌'], functions:['用餐'], anchors:[surface('top',.76,1.32,.72)],
    build(box) {
      box('top',[1.4,.06,.8],[0,.73,0]);
      for (const x of [-.61,.61]) for (const z of [-.31,.31])
        box('leg',[.075,.70,.075],[x,.35,z],true);
    }
  },
  {
    id:'furniture_dining_chair_01', name:'餐椅', category:'furniture', role:'seat',
    aliases:['椅子','木椅'], functions:['就座'], anchors:[surface('seat',.45,.4,.35)],
    build(box) {
      box('seat',[.46,.05,.46],[0,.425,0]);
      box('back',[.46,.41,.045],[0,.655,-.2075]);
      for (const x of [-.185,.185]) for (const z of [-.18,.18])
        box('leg',[.045,.4,.045],[x,.2,z],true);
    }
  },
  {
    id:'prop_thermos_01', name:'保温杯', category:'prop', role:'thermos',
    aliases:['水杯','杯子'], functions:['饮水'], anchors:[],
    build(box, cylinder) {
      cylinder('body',.044,.18,.09);
      cylinder('cap',.046,.035,.1975,true);
    }
  }
];

export async function createModels() {
  const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
  renderer.setSize(320,240);
  renderer.setClearColor(0x263239);
  const scene = new T.Scene(), sun = new T.DirectionalLight(0xffecd2,2.15);
  sun.position.set(3,5,4);
  scene.add(new T.HemisphereLight(0xe1eeff,0xaab3c4,1.75),sun);
  const materials = [0xdad5c9,0x66818b].map(color=>new T.MeshStandardMaterial({color,roughness:.8}));
  const camera = new T.OrthographicCamera(-4/3,4/3,1,-1,.01,20);
  const results = [];
  for (const {build,...meta} of designs) {
    const group = new T.Group();
    group.name = meta.id;
    function part(name,geometry,position,accent) {
      const mesh = new T.Mesh(geometry,materials[Number(!!accent)]);
      mesh.name = name + '_' + group.children.length;
      mesh.position.set(...position);
      group.add(mesh);
    }
    build((name,d,p,a)=>part(name,new T.BoxGeometry(...d),p,a),
          (name,r,h,y,a)=>part(name,new T.CylinderGeometry(r,r,h,24),[0,y,0],a));
    const buf = await new GLTFExporter().parseAsync(group,{binary:true});
    // Measure and render the exported geometry, including all child transforms.
    const model = (await new GLTFLoader().parseAsync(buf,'')).scene;
    const bounds = new T.Box3().setFromObject(model,true);
    const vector = v=>v.toArray().map(n=>+n.toFixed(5));
    const min=vector(bounds.min), max=vector(bounds.max), size=vector(bounds.getSize(new T.Vector3()));
    if (min[1]!==0 || min[0]!==-max[0] || min[2]!==-max[2]) throw Error(meta.id+' 原点错误');
    const center = bounds.getCenter(new T.Vector3());
    camera.position.copy(center).add(new T.Vector3(3,2.3,4));
    camera.lookAt(center);
    camera.zoom=1.6/Math.hypot(...size);
    camera.updateProjectionMatrix();
    scene.add(model);
    renderer.render(scene,camera);
    const png = renderer.domElement.toDataURL('image/png').split(',')[1];
    scene.remove(model);
    const glb = btoa(Array.from(new Uint8Array(buf),n=>String.fromCharCode(n)).join(''));
    results.push({meta:{...meta, size, bounds:{min,max}},glb,png});
  }
  renderer.dispose();
  return results;
}

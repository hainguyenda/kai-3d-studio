import * as T from 'three'

// Real scene depth, measured in camera space. Avoid bleeding the sharp foreground
// into the background at glasses, backpack and bridge edges.
export class FocusPass{
 private buffer=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:2,type:T.HalfFloatType})
 private material=new T.ShaderMaterial({
  uniforms:{frame:{value:this.buffer.texture},depth:{value:this.buffer.depthTexture},focus:{value:1},planes:{value:new T.Vector2()},pixel:{value:new T.Vector2()},strength:{value:0}},
  vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
    varying vec2 v;
    uniform sampler2D frame,depth;
    uniform vec2 planes,pixel;
    uniform float strength,focus;
    float zAt(vec2 uv){
      float d=texture2D(depth,uv).x;
      return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
    }
    void main(){
      float z=zAt(v);
      float blur=strength*smoothstep(.06,.92,abs(1.-focus/z));
      vec3 col=texture2D(frame,v).rgb;
      float count=1.;
      if(blur>.2){
        for(int i=0;i<16;i++){
          float a=float(i)*2.39996;
          vec2 p=v+blur*pixel*sqrt((float(i)+.5)/16.)*vec2(cos(a),sin(a));
          float keep=smoothstep(.05,.42,abs(1.-focus/zAt(p)));
          col+=texture2D(frame,p).rgb*keep;
          count+=keep;
        }
      }
      gl_FragColor=vec4(col/count,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 private quad=new T.Mesh(new T.PlaneGeometry(2,2),this.material)
 private camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 draw(r:T.WebGLRenderer,scene:T.Scene,c:T.PerspectiveCamera,focus:number,amount:number){
  const u=this.material.uniforms,{width,height}=r.domElement
  this.buffer.setSize(width,height)
  u.planes.value.set(c.near,c.far);u.focus.value=focus
  u.strength.value=amount*Math.min(width,height)/1080
  u.pixel.value.set(1/width,1/height)
  const prior=r.getRenderTarget()
  try{r.setRenderTarget(this.buffer);r.render(scene,c)}finally{r.setRenderTarget(prior)}
  r.render(this.quad,this.camera)
 }
 dispose(){this.buffer.dispose();this.quad.geometry.dispose();this.material.dispose()}
}

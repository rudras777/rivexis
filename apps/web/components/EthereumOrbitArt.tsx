/** One static orbital ellipse: its rear arc is occluded by the opaque medallion. */
function OrbitArc({front=false}:{front?:boolean}){
 return <svg className={`orbitArc ${front?'orbitFront':'orbitRear'}`} viewBox="0 0 1280 1147" focusable="false"><g transform="translate(640 580) rotate(-29)"><path d={`M667 0 A667 140 0 0 ${front?1:0} -667 0`} fill="none" stroke="var(--color-accent)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity={front?0.95:0.65}/></g></svg>;
}

export function EthereumOrbitArt(){
 return <div className="ethereumOrbitArt" aria-hidden="true"><div className="ethereumOrbitVisual">
  <OrbitArc/>
  <img src="/brand/ethereum-orbit-1280.webp" srcSet="/brand/ethereum-orbit-640.webp 640w, /brand/ethereum-orbit-1280.webp 1280w" sizes="(max-width: 600px) calc(100vw - 48px), (max-width: 850px) 560px, 44vw" alt="" width={1280} height={1147} fetchPriority="high" decoding="async"/>
  <OrbitArc front/>
 </div></div>;
}

import Link from "next/link";
import {Brand} from "./Brand";
export function AuthFrame({children}:{children:React.ReactNode;mode?:"login"|"signup"|"verification"|"recovery"}){
  return <main className="formPage authEntry authSplit">
    <div className="authContent">
      <header className="authIdentity"><Brand/><Link className="authBack" href="/">Back to site</Link></header>
      <section className="formCard">{children}<noscript><p className="authNote" role="status">Enable JavaScript to use secure account forms.</p></noscript></section>
    </div>
    <div className="authVisual" aria-hidden="true"><div className="authVisualOrbit"><img src="/brand/ethereum-orbit-1280.webp" srcSet="/brand/ethereum-orbit-640.webp 640w, /brand/ethereum-orbit-1280.webp 1280w" sizes="40vw" width={1280} height={1147} alt="" loading="lazy" decoding="async"/></div></div>
  </main>;
}

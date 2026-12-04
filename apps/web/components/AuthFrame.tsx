import Link from "next/link";
import {Brand} from "./Brand";
export function AuthFrame({children}:{children:React.ReactNode;mode?:"login"|"signup"|"verification"|"recovery"}){
  return <main className="formPage authEntry"><section className="authEditorial"><div className="authIdentity"><Brand variant="lockup"/><Link className="textButton" href="/">← Back to the public site</Link></div><small>No custody or automatic execution</small></section><section className="formCard">{children}<noscript><p className="authNote" role="status">Enable JavaScript to use secure account forms.</p></noscript></section></main>;
}

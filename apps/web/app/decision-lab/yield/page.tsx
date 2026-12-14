import type {Metadata} from 'next';
import {YieldWorkbench} from '../../../components/decision-lab/YieldWorkbench';
export const metadata:Metadata={title:'Manual Yield Analysis',description:'Manual rate-income and LP-versus-hold scenarios.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/yield'},robots:{index:false,follow:true}};
export default function Page(){return <YieldWorkbench/>}

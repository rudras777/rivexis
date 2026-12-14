import type {Metadata} from 'next';
import {ExitWorkbench} from '../../../components/decision-lab/ExitWorkbench';
export const metadata:Metadata={title:'Manual Exit Analysis',description:'Manual exit-cost and supplied-liquidity scenarios.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/exit'},robots:{index:false,follow:true}};
export default function Page(){return <ExitWorkbench/>}

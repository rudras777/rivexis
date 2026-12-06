import type {Metadata} from 'next';
import {PretradeWorkbench} from '../../../components/decision-lab/PretradeWorkbench';
export const metadata:Metadata={title:'Manual Pre-Trade',description:'Explicit manual spot, linear-contract, sizing and dilution scenarios. No trading or live price feed.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/pre-trade'},robots:{index:false,follow:true}};
export default function Page(){return <PretradeWorkbench/>}

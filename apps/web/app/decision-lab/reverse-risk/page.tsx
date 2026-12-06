import type {Metadata} from 'next';
import {ReverseWorkbench} from '../../../components/decision-lab/ReverseWorkbench';
export const metadata:Metadata={title:'Manual Reverse Risk',description:'Explicit manual loss budgets and illustrative collateral targets. No protocol liquidation or execution.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/reverse-risk'},robots:{index:false,follow:true}};
export default function Page(){return <ReverseWorkbench/>}

import type {Metadata} from 'next';
import {HedgeWorkbench} from '../../../components/decision-lab/HedgeWorkbench';
export const metadata:Metadata={title:'Manual Hedge Comparison',description:'Local manual linear hedge scenarios with declared funding and costs.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/hedge'},robots:{index:false,follow:true}};
export default function Page(){return <HedgeWorkbench/>}

import type {Metadata} from 'next';
import {ReturnResearchWorkbench} from '../../../components/decision-lab/ReturnResearchWorkbench';
export const metadata:Metadata={title:'Manual Return Research',description:'Local supplied-return CSV research with explicit source, period and alignment. No upload or verified performance.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/returns'},robots:{index:false,follow:true}};
export default function Page(){return <ReturnResearchWorkbench/>}

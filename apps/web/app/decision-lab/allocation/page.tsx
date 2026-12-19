import type {Metadata} from 'next';
import {AllocationWorkbench} from '../../../components/decision-lab/AllocationWorkbench';
export const metadata:Metadata={title:'Manual Allocation Candidates',description:'Local sampled long-only allocation comparisons with declared costs and constraints.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/allocation'},robots:{index:false,follow:true}};
export default function Page(){return <AllocationWorkbench/>}

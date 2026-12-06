import type {Metadata} from 'next';
import {ManualWorkbench} from '@/components/decision-lab/ManualWorkbench';

export const metadata:Metadata={
 title:'Decision Lab',
 description:'Manual, reproducible financial scenario calculations. No wallet connection or trade execution.',
 alternates:{canonical:'https://rivexis.rvea.info/decision-lab'},
 robots:{index:false,follow:true},
};
export default function DecisionLab(){return <ManualWorkbench/>}

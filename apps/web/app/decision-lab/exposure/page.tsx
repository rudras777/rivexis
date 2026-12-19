import type {Metadata} from 'next';
import {ExposureWorkbench} from '../../../components/decision-lab/ExposureWorkbench';
export const metadata:Metadata={title:'Manual Hidden Exposure',description:'Local manual look-through exposure and qualitative dependency analysis.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/exposure'},robots:{index:false,follow:true}};
export default function Page(){return <ExposureWorkbench/>}

import type {Metadata} from 'next';
import {ReviewWorkbench} from '../../../components/decision-lab/ReviewWorkbench';
export const metadata:Metadata={title:'Manual Decision Review',description:'Local manual rule replay and supplied-outcome comparison.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/review'},robots:{index:false,follow:true}};
export default function Page(){return <ReviewWorkbench/>}

import type {Metadata} from 'next';
import {JournalWorkbench} from '../../../components/decision-lab/JournalWorkbench';
export const metadata:Metadata={title:'Local Decision Journal',description:'Local file-based revisions for manual Yield and Exit reports.',alternates:{canonical:'https://rivexis.rvea.info/decision-lab/journal'},robots:{index:false,follow:true}};
export default function Page(){return <JournalWorkbench/>}

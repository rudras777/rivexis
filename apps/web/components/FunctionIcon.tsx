/* Shared local 24px stroke vocabulary. Icons are decorative; controls own labels. */
const paths={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 wallet:'M3 6h16v14H3z M3 6V3h13v3 M15 11h6v5h-6z',
 account:'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4 21v-3a8 8 0 0 1 16 0v3',
 risk:'M12 2l8 3v6c0 5-8 11-8 11S4 16 4 11V5z M12 7v6 M12 16v1',
 scenario:'M2 12h5l3-8 4 16 3-8h5',
 transaction:'M3 7h18l-4-4 M21 17H3l4 4',
 gas:'M4 21V3h10v18 M2 21h14 M4 10h10 M17 5l3 3v9a2 2 0 0 1-4 0v-4h-2 M18 6v4h2',
 defense:'M12 2l8 3v6c0 5-8 11-8 11S4 16 4 11V5z M8 11l3 3 5-6',
 network:'M9 3h6v6H9z M2 15h6v6H2z M16 15h6v6h-6z M12 9v3H5v3 M12 12h7v3',
 contract:'M5 2h10l4 4v16H5z M14 2v5h5 M9 11l-2 3 2 3 M15 11l2 3-2 3',
 report:'M5 2h10l4 4v16H5z M14 2v5h5 M8 12h8 M8 16h8',
 history:'M3 11a9 9 0 1 1 2 7 M3 4v7h7 M12 7v5l3 2',
 settings:'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6',
 workspace:'M3 8l9-5 9 5-9 5z M3 13l9 5 9-5 M3 18l9 5 9-5',
 research:'M3 20V4 M3 20h18 M6 15l5-6 4 3 6-8',
 monitor:'M3 4h18v13H3z M8 21h8 M12 17v4 M6 11h3l2-4 3 7 2-3h2',
 notification:'M5 17h14l-2-3V9a5 5 0 0 0-10 0v5z M10 21h4',
 appearance:'M12 3a9 9 0 1 0 9 9 9 9 0 0 1-9-9',
 session:'M3 3h18v13H3z M8 21h8 M12 16v5',
 accessibility:'M10 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M4 9h16 M12 9v6 M8 22l4-7 4 7',
 privacy:'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
 finance:'M3 20V4 M8 20V10 M13 20V7 M18 20V3 M22 20H2'
} as const;
function iconKey(name:string):keyof typeof paths{
 const key=name.toLowerCase();
 if(key.includes('connected wallet')||key.includes('wallet'))return 'wallet';
 if(key.includes('appearance'))return 'appearance';
 if(key.includes('accessibility'))return 'accessibility';
 if(key.includes('privacy'))return 'privacy';
 if(key.includes('financial'))return 'finance';
 if(key.includes('session'))return 'session';
 if(key.includes('notification'))return 'notification';
 if(key.includes('profile')||key.includes('account'))return 'account';
 if(key.includes('history')||key.includes('historical'))return 'history';
 if(key.includes('report'))return 'report';
 if(key.includes('risk')||key.includes('liquidation')||key.includes('security'))return 'risk';
 if(key.includes('stress')||key.includes('scenario'))return 'scenario';
 if(key.includes('gas'))return 'gas';
 if(key.includes('transaction'))return 'transaction';
 if(key.includes('decision')||key.includes('defense'))return 'defense';
 if(key.includes('contract'))return 'contract';
 if(key.includes('chain')||key.includes('network'))return 'network';
 if(key.includes('setting'))return 'settings';
 if(key.includes('workspace'))return 'workspace';
 if(key.includes('monitor'))return 'monitor';
 if(key.includes('research')||key.includes('method'))return 'research';
 return 'overview';
}
export function FunctionIcon({name}:{name:string}){
 return <svg className="functionIcon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[iconKey(name)]}/></svg>;
}

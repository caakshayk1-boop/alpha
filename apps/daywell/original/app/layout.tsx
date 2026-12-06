import type { Metadata } from 'next';
export const metadata: Metadata={title:'Daywell — Your life, in sync',description:'Your wellbeing, your rhythm, your people.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}

import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'Cedar Lake Forms',description:'Employee PO and VPO forms for Cedar Lake Carpentry',appleWebApp:{capable:true,title:'CLC Forms',statusBarStyle:'default'},icons:{icon:'/icon.svg',apple:'/icon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}

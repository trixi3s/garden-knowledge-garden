import type { Metadata } from 'next';
import './globals.css';
import './botanical.css';
import './garden-theme.css';
import './garden-compact.css';
import './garden-onboarding.css';
import GardenFrame from './components/garden-frame';
import {brand} from '@/lib/brand';
export const metadata: Metadata = {
  title:brand.title,
  description:'링크부터 문서와 사진까지. 나의 자료를 한곳에 모으고, 찾고, 3D 공간에서 연결하세요.',
  icons:{icon:'/favicon.svg'},
};
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ko"><body><GardenFrame>{children}</GardenFrame></body></html>; }

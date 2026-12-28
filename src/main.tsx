import {StrictMode, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { YearEndCampaignPage } from './pages/YearEndCampaignPage';
import {campaignActive, CAMPAIGN_TITLE, CAMPAIGN_DESCRIPTION} from './lib/yearEndCampaign';
import './index.css';

const metaSelectors = ['meta[name="description"]','meta[property="og:title"]','meta[property="og:description"]','meta[name="twitter:title"]','meta[name="twitter:description"]'];
const rootPath = import.meta.env.BASE_URL;
const campaignAvailable = () => import.meta.env.VITE_CAMPAIGN_BUILD_EXPIRED !== '1' && campaignActive();
function legalPage() {
  return location.pathname.replace(/index\.html$/, '') === rootPath &&
    ['terms','privacy','notice','driver-notice'].includes(new URLSearchParams(location.search).get('page') || '');
}
function restoreMeta() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-normal-content]')) el.setAttribute('content',el.dataset.normalContent || '');
  for (const el of document.querySelectorAll<HTMLElement>('[data-campaign-canonical]')) {
    const attribute = el.tagName === 'LINK' ? 'href' : 'content';
    el.setAttribute(attribute,el.dataset.campaignCanonical || '');
  }
}
function Entry() {
  const [active,setActive] = useState(campaignAvailable);
  const [legal,setLegal] = useState(legalPage);
  useEffect(() => {
    const update = () => {setActive(campaignAvailable());setLegal(legalPage());};
    const interval = window.setInterval(update,1000);
    window.addEventListener('popstate',update); window.addEventListener('focus',update);
    document.addEventListener('visibilitychange',update);
    return () => {clearInterval(interval);window.removeEventListener('popstate',update);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update);};
  }, []);
  useEffect(() => {
    const preview = document.getElementById('campaign-preview');
    if (preview) preview.hidden = true;
    const pause = document.querySelector<HTMLElement>('.pause-notice');
    if (pause) pause.style.display = active ? 'none' : '';
    const normalSchema = document.getElementById('normal-structured-data') as HTMLScriptElement | null;
    const campaignSchema = document.getElementById('campaign-structured-data') as HTMLScriptElement | null;
    if (normalSchema) normalSchema.type = active && !legal ? 'application/json' : 'application/ld+json';
    if (campaignSchema) campaignSchema.type = active && !legal ? 'application/ld+json' : 'application/json';
    if (active && !legal) {
      document.title=CAMPAIGN_TITLE;
      metaSelectors.forEach((s,i)=>document.querySelector(s)?.setAttribute('content',i===1||i===3?CAMPAIGN_TITLE:CAMPAIGN_DESCRIPTION));
      document.querySelector('link[rel="canonical"]')?.setAttribute('href','https://takeshimonoseki.github.io/keikamotsutake/');
      document.querySelector('meta[property="og:url"]')?.setAttribute('content','https://takeshimonoseki.github.io/keikamotsutake/');
    } else { restoreMeta(); }
    // 本来のAppは合法務・通常画面でタイトル等を管理する。
  },[active,legal]);
  return active && !legal ? <YearEndCampaignPage/> : <App key={active?'legal':'normal'}/>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Entry/></StrictMode>);

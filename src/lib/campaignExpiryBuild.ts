import { CAMPAIGN_END } from './yearEndCampaign.ts';

// The deployed static HTML is also consumed without JavaScript (search/social crawlers).
// Clean the dated campaign metadata and fallback from built files only.
export function campaignBuildExpired(now = Date.now()) {
  return now >= CAMPAIGN_END;
}

export function cleanupExpiredCampaignHtml(html: string): string {
  return html
    .replace(/<title data-normal-title="([^"]*)">[\s\S]*?<\/title>/g, '<title>$1</title>')
    .replace(/(<meta\b[^>]*?\bcontent=")[^"]*("\s+data-normal-content=")([^"]*)"/g, '$1$3"')
    .replace(/\s+data-campaign-canonical="[^"]*"/g, '')
    .replace(/<script type="application\/json" id="normal-structured-data">/g, '<script type="application/ld+json" id="normal-structured-data">')
    .replace(/<script\b[^>]*\bid="(?:campaign-structured-data|campaign-boot|campaign-legacy-redirect|campaign-legal-note-script)"[^>]*>[\s\S]*?<\/script>\s*/g, '')
    .replace(/<section id="campaign-preview"[^>]*>[\s\S]*?<\/section>\s*/g, '')
    .replace(/<aside id="campaign-legal-note"[^>]*>[\s\S]*?<\/aside>\s*/g, '')
    .replace(/<noscript id="campaign-faq-note"[^>]*>[\s\S]*?<\/noscript>\s*/g, '');
}

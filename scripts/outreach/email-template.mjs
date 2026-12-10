/**
 * Sci-Fi Orbital HTML & Plain-Text Email Renderer for Vince Alvarez Portfolio Outreach
 * Styled to match vincealvarez.site (voidObsidian #04060B, hullCharcoal #0B101A,
 * anodizedTitanium #151E2E, orbitalCyan #38BDF8, earthAmberTerminator #F59E0B).
 */

export const CALENDLY_URL = 'https://calendly.com/hgtproductions1/30min';
export const PORTFOLIO_URL = 'https://vincealvarez.site';
export const SHOWREEL_PAGE_URL = 'https://vincealvarez.site/#showreel';
export const SHOWREEL_MP4_URL = 'https://vincealvarez.site/video/vince-showreel.mp4';
export const SHOWREEL_GIF_URL = 'https://vincealvarez.site/email/vince-showreel-preview.gif';
export const SHOWREEL_POSTER_URL = 'https://vincealvarez.site/email/vince-showreel-poster.jpg';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ISSUE_META = {
  no_website: {
    badge: 'NO STANDALONE WEBSITE',
    accent: '#F59E0B',
    badgeBg: '#2A1F0D',
    badgeText: '#FCD34D',
  },
  broken_website: {
    badge: 'WEBSITE UNREACHABLE / DOWN',
    accent: '#F59E0B',
    badgeBg: '#2A1F0D',
    badgeText: '#FCD34D',
  },
  insecure_http: {
    badge: 'HTTP "NOT SECURE" WARNING',
    accent: '#F59E0B',
    badgeBg: '#2A1F0D',
    badgeText: '#FCD34D',
  },
  non_mobile_legacy: {
    badge: 'NON-RESPONSIVE ON MOBILE',
    accent: '#38BDF8',
    badgeBg: '#0E293D',
    badgeText: '#7DD3FC',
  },
  outdated_design: {
    badge: 'LEGACY WEBSITE AUDIT',
    accent: '#38BDF8',
    badgeBg: '#0E293D',
    badgeText: '#7DD3FC',
  },
};

function sanitizeUpgrades(upgrades) {
  if (Array.isArray(upgrades) && upgrades.length >= 3) {
    return upgrades.slice(0, 3);
  }
  return [
    'Clean mobile-first design with instant HTTPS and fast load speed',
    'Clear service breakdown built for local search and Google Maps clicks',
    'Direct quote, booking, or contact flow connected straight to your inbox',
  ];
}

function buildSubject(lead) {
  const shortName = String(lead.businessName || 'your business')
    .replace(/,?\s+(inc|llc|ltd|corp|co|pllc|pc)\.?$/i, '')
    .trim()
    .slice(0, 38);

  if (lead.auditStatus === 'no_website') {
    return `quick website idea for ${shortName}`;
  }
  if (lead.auditStatus === 'insecure_http' || lead.auditStatus === 'broken_website') {
    return `${shortName} website check`;
  }
  if (lead.auditStatus === 'non_mobile_legacy') {
    return `${shortName} mobile site note`;
  }
  return `quick site note for ${shortName}`;
}

export function renderOutreachEmail(lead) {
  const issue = ISSUE_META[lead.auditStatus] || ISSUE_META.outdated_design;
  const businessName = escapeHtml(lead.businessName);
  const category = escapeHtml(lead.category || 'Local Business');
  const location = escapeHtml(lead.location || 'United States');
  const currentWebsiteLabel = lead.currentWebsite ? escapeHtml(lead.currentWebsite.replace(/^https?:\/\//i, '').replace(/\/$/, '')) : 'No standalone website listed';
  const customReason = escapeHtml(lead.customReason);
  const upgrades = sanitizeUpgrades(lead.recommendedUpgrades).map(escapeHtml);
  const demoUrl = lead.matchedConceptUrl && lead.matchedConceptUrl.startsWith('https://')
    ? lead.matchedConceptUrl
    : PORTFOLIO_URL;
  const demoLabel = escapeHtml(lead.matchedConceptLabel || 'Explore live interactive examples');
  const subject = lead.subjectOverride || buildSubject(lead);
  const preheader = `${lead.customReason.slice(0, 115)} Book a 30-min call or watch the showreel.`;

  const html = `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(subject)}</title>
<style>
:root{color-scheme:dark;supported-color-schemes:dark;}
body,table,td{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;}
@media only screen and (max-width:620px){
  .wrap{width:100%!important;}
  .pad{padding:20px 16px!important;}
  .h1{font-size:22px!important;line-height:28px!important;}
  .btn-cell{display:block!important;width:100%!important;padding:0 0 10px 0!important;}
}
@media (prefers-color-scheme:dark){
  .dark-bg{background-color:#04060B!important;}
  .dark-card{background-color:#0B101A!important;}
  .dark-panel{background-color:#151E2E!important;}
}
@supports (font: -apple-system-body){
  .video-block{display:block!important;max-height:none!important;}
  .video-fallback{display:none!important;}
}
</style>
</head>
<body class="dark-bg" style="margin:0;padding:0;background-color:#04060B;color:#F4F7FB;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="dark-bg" style="background-color:#04060B;width:100%;">
  <tr>
    <td align="center" style="padding:24px 12px 32px;">
      <table role="presentation" class="wrap dark-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background-color:#0B101A;border:1px solid #243247;border-radius:16px;overflow:hidden;">
        <!-- Top Orbital Telemetry Bar -->
        <tr>
          <td style="padding:14px 24px;background-color:#080D16;border-bottom:1px solid #1C293B;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#38BDF8;font-weight:700;">
                  <span style="color:#34D399;">&#9679;</span> VINCE ALVAREZ // WEB STUDIO
                </td>
                <td align="right" style="font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1px;">
                  <a href="${PORTFOLIO_URL}" target="_blank" rel="noopener" style="color:#94A3B8;text-decoration:none;">VINCEALVAREZ.SITE &#8599;</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Intro & Personal Note -->
        <tr>
          <td class="pad" style="padding:26px 24px 18px;">
            <p style="margin:0 0 8px;font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1.3px;text-transform:uppercase;color:#7DD3FC;">
              01 // CUSTOM BUILD BRIEF &middot; ${category.toUpperCase()}
            </p>
            <h1 class="h1" style="margin:0 0 14px;font-size:25px;line-height:32px;font-weight:700;color:#F4F7FB;letter-spacing:-0.02em;">
              A custom website built for ${businessName}.
            </h1>
            <p style="margin:0 0 12px;font-size:15px;line-height:23px;color:#CBD5E1;">
              Hi ${businessName} team,
            </p>
            <p style="margin:0;font-size:15px;line-height:23px;color:#CBD5E1;">
              I'm Vince, an independent web designer (50+ custom websites launched and 200+ production sites supported). While researching ${category.toLowerCase()} businesses in ${location}, I checked your online setup and noticed a straightforward upgrade opportunity that can turn local searches into direct customer inquiries.
            </p>
          </td>
        </tr>

        <!-- Customized Audit Diagnosis Card -->
        <tr>
          <td class="pad" style="padding:4px 24px 20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="dark-panel" style="background-color:#151E2E;border:1px solid #243247;border-left:4px solid ${issue.accent};border-radius:10px;">
              <tr>
                <td style="padding:18px 18px 16px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td>
                        <span style="display:inline-block;padding:4px 9px;background-color:${issue.badgeBg};border:1px solid ${issue.accent};border-radius:999px;font-family:'Courier New',Courier,monospace;font-size:10px;font-weight:700;letter-spacing:1px;color:${issue.badgeText};">
                          ${issue.badge}
                        </span>
                      </td>
                      <td align="right" style="font-family:'Courier New',Courier,monospace;font-size:11px;color:#94A3B8;">
                        ${currentWebsiteLabel}
                      </td>
                    </tr>
                  </table>

                  <p style="margin:12px 0 6px;font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#7DD3FC;">
                    Why a new website helps right now
                  </p>
                  <p style="margin:0 0 14px;font-size:14px;line-height:22px;color:#F4F7FB;">
                    ${customReason}
                  </p>

                  <p style="margin:0 0 6px;font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#94A3B8;">
                    What I'd ship for you on an agreed timeline
                  </p>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr><td style="padding:2px 0;font-size:13px;line-height:20px;color:#CBD5E1;"><span style="color:#38BDF8;font-weight:700;">&#8226;</span>&nbsp; ${upgrades[0]}</td></tr>
                    <tr><td style="padding:2px 0;font-size:13px;line-height:20px;color:#CBD5E1;"><span style="color:#38BDF8;font-weight:700;">&#8226;</span>&nbsp; ${upgrades[1]}</td></tr>
                    <tr><td style="padding:2px 0;font-size:13px;line-height:20px;color:#CBD5E1;"><span style="color:#38BDF8;font-weight:700;">&#8226;</span>&nbsp; ${upgrades[2]}</td></tr>
                  </table>

                  <p style="margin:12px 0 0;font-size:13px;line-height:19px;">
                    <a href="${escapeHtml(demoUrl)}" target="_blank" rel="noopener" style="color:#38BDF8;text-decoration:none;font-weight:600;">Preview relevant work: ${demoLabel} &#8599;</a>
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Portfolio Showreel Video Showcase -->
        <tr>
          <td class="pad" style="padding:0 24px 20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#070C14;border:1px solid #243247;border-radius:12px;overflow:hidden;">
              <tr>
                <td style="padding:10px 14px;border-bottom:1px solid #1C293B;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td style="font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#7DD3FC;">
                        02 // PORTFOLIO SHOWREEL (00:42)
                      </td>
                      <td align="right" style="font-family:'Courier New',Courier,monospace;font-size:11px;color:#94A3B8;">
                        WATCH MY BUILD QUALITY
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding:0;background-color:#04060B;">
                  <!--[if mso]>
                  <a href="${SHOWREEL_PAGE_URL}" target="_blank" rel="noopener">
                    <img src="${SHOWREEL_POSTER_URL}" width="552" alt="Watch Vince Alvarez Website Design Showreel" style="display:block;width:100%;max-width:552px;height:auto;border:0;" />
                  </a>
                  <![endif]-->
                  <!--[if !mso]><!-->
                  <div class="video-block" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
                    <video width="552" controls="controls" autoplay="autoplay" muted="muted" loop="loop" playsinline="playsinline" poster="${SHOWREEL_POSTER_URL}" style="display:block;width:100%;max-width:552px;height:auto;background-color:#04060B;">
                      <source src="${SHOWREEL_MP4_URL}" type="video/mp4" />
                    </video>
                  </div>
                  <div class="video-fallback" style="display:block;">
                    <a href="${SHOWREEL_PAGE_URL}" target="_blank" rel="noopener" style="text-decoration:none;display:block;">
                      <img src="${SHOWREEL_GIF_URL}" width="552" alt="Watch Vince Alvarez Website Design Showreel on vincealvarez.site" style="display:block;width:100%;max-width:552px;height:auto;border:0;" />
                    </a>
                  </div>
                  <!--<![endif]-->
                </td>
              </tr>
              <tr>
                <td style="padding:10px 14px;font-size:12px;line-height:18px;color:#94A3B8;">
                  Click the reel above to view full-screen interactive builds and client work at <a href="${SHOWREEL_PAGE_URL}" target="_blank" rel="noopener" style="color:#7DD3FC;text-decoration:underline;">vincealvarez.site</a>.
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Calendly CTA & Portfolio Link -->
        <tr>
          <td class="pad" style="padding:0 24px 24px;">
            <p style="margin:0 0 14px;font-size:14px;line-height:21px;color:#CBD5E1;">
              If you'd like, I can walk through a quick layout idea tailored for ${businessName} (fixed-price scope, clear handover, zero agency bloat). Grab any open slot on my calendar below or just reply to this email:
            </p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td class="btn-cell" style="padding:0 12px 0 0;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td align="center" style="background-color:#38BDF8;border-radius:999px;">
                        <a href="${CALENDLY_URL}" target="_blank" rel="noopener" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#04060B;text-decoration:none;letter-spacing:0.01em;">
                          Book a 30-Min Call &rarr;
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
                <td class="btn-cell">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td align="center" style="background-color:#151E2E;border:1px solid #334155;border-radius:999px;">
                        <a href="${PORTFOLIO_URL}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 20px;font-size:13px;font-weight:600;color:#F4F7FB;text-decoration:none;">
                          Visit Website &#8599;
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Signature & Opt-Out Footer -->
        <tr>
          <td style="padding:18px 24px 22px;background-color:#080D16;border-top:1px solid #1C293B;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#F4F7FB;">
              Vince Elijah Alvarez
            </p>
            <p style="margin:0 0 10px;font-size:12px;line-height:18px;color:#94A3B8;">
              Independent Website Designer &amp; WordPress Specialist &middot; Working Worldwide<br>
              <a href="mailto:hgtproductions1@gmail.com" style="color:#7DD3FC;text-decoration:none;">hgtproductions1@gmail.com</a> &middot; <a href="${PORTFOLIO_URL}" target="_blank" rel="noopener" style="color:#7DD3FC;text-decoration:none;">vincealvarez.site</a> &middot; <a href="${CALENDLY_URL}" target="_blank" rel="noopener" style="color:#7DD3FC;text-decoration:none;">calendly.com/hgtproductions1/30min</a>
            </p>
            <p style="margin:0 0 8px;font-size:11px;line-height:17px;color:#64748B;">
              ${escapeHtml(process.env.OUTREACH_POSTAL_ADDRESS || '#2450 Vinzon Ave., Lag-on, Daet, Camarines Norte, Philippines 4600')}
            </p>
            <p style="margin:0;font-size:11px;line-height:17px;color:#64748B;">
              Not looking to build or refresh your website right now? Reply "no thanks" and I will remove ${escapeHtml(lead.email)} from follow-ups immediately.
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const postalLine = process.env.OUTREACH_POSTAL_ADDRESS || '#2450 Vinzon Ave., Lag-on, Daet, Camarines Norte, Philippines 4600';
  const text = [
    `Hi ${lead.businessName} team,`,
    '',
    `I'm Vince, an independent website designer (50+ custom websites launched, 200+ WordPress sites supported). While researching ${lead.category || 'local'} businesses in ${lead.location || 'your area'}, I noticed something specific on your web presence:`,
    '',
    `[${issue.badge}]`,
    lead.customReason,
    '',
    "What I'd ship for you on an agreed timeline:",
    `- ${sanitizeUpgrades(lead.recommendedUpgrades)[0]}`,
    `- ${sanitizeUpgrades(lead.recommendedUpgrades)[1]}`,
    `- ${sanitizeUpgrades(lead.recommendedUpgrades)[2]}`,
    '',
    `Watch my 42-second portfolio showreel: ${SHOWREEL_PAGE_URL}`,
    `Relevant example: ${demoUrl}`,
    `Book a quick 30-min chat (no pressure): ${CALENDLY_URL}`,
    '',
    'Best,',
    'Vince Elijah Alvarez',
    'Independent Website Designer · hgtproductions1@gmail.com · https://vincealvarez.site',
    postalLine,
    '',
    `Not looking to build or refresh your website right now? Reply "no thanks" and I won't follow up.`,
  ].join('\n');

  return { subject, preheader, html, text };
}

export function getTestLead(recipientEmail = 'caalnr13@gmail.com') {
  return {
    id: 'test-caalnr13',
    businessName: 'Northside Plumbing & Heating',
    category: 'Plumbing & HVAC Contractor',
    location: 'Portland, ME',
    email: recipientEmail,
    currentWebsite: 'http://northsideplumbing-sample.example',
    sourceUrl: PORTFOLIO_URL,
    auditStatus: 'insecure_http',
    customReason:
      'Your site currently serves over unencrypted HTTP with no mobile viewport scaling, so Chrome displays a "Not Secure" banner to emergency homeowners searching on their phones and pushes mobile quote requests onto a zoomed-out desktop layout.',
    recommendedUpgrades: [
      'Instant HTTPS encryption & mobile-first layout built for emergency phone clicks',
      'Dedicated service & neighborhood pages structured cleanly for local Google Search',
      '24/7 dispatch request form connected directly to your team inbox',
    ],
    matchedConceptUrl: 'https://vincealvarez.site/concepts/stillform/',
    matchedConceptLabel: 'Custom Craft & Service Showcase Build',
    mxVerified: true,
    subjectOverride: 'northside plumbing website check [test preview]',
  };
}

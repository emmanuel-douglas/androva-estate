// Privacy, terms, contact and not-found.
import { CONTACT_EMAIL, CONTACT_PHONE } from './config.js';
import { h, emptyState } from './ui.js';

const doc = (root, title, sections) => root.replaceChildren(h('article', { class: 'doc' },
  h('h1', {}, title), sections.flatMap(([heading, text]) => [h('h2', {}, heading), h('p', {}, text)])));

export const privacyView = (root) => doc(root, 'Privacy policy', [
  ['What we collect', 'When you create an account we store your email address, name, account type and, if you add it, your phone number. When you publish a property we store its details, photos and the contact details you enter.'],
  ['What is public', 'Published listings, their photos, the owner name and owner type, and the listing contact details can be seen by anyone. Photo files can be opened by anyone who has their link, including photos on drafts.'],
  ['On your device', 'Saved and recently viewed properties and your sign-in session are kept in your browser. Clearing browser data removes them.'],
  ['Service providers', 'Accounts, data and photos are hosted by Supabase. The website files are served by its web host, and code and fonts are loaded from jsDelivr and Google Fonts. These providers may receive technical information such as your IP address.'],
  ['Your choices', 'You can edit or delete your listings from your dashboard and edit your profile at any time. To have your account deleted, use the contact page.']
]);

export const termsView = (root) => doc(root, 'Terms and conditions', [
  ['The service', 'Androva Estate is a place where owners and agents publish properties and people find them. Androva is not a party to any rental or sale.'],
  ['Listing rules', 'Only list property you own or are authorised to market. Details, prices and photos must be accurate, and you must close a listing once it is no longer available.'],
  ['Verification', 'A listing is unverified unless it shows the Verified badge. A badge does not replace your own checks.'],
  ['Stay safe', 'Visit a property and confirm ownership before paying anyone. Androva does not currently collect payments through this website.'],
  ['Removal', 'Androva may hide or remove listings or accounts that break these terms or the law of Malawi.']
]);

export function contactView(root) {
  const has = CONTACT_EMAIL || CONTACT_PHONE;
  root.replaceChildren(h('article', { class: 'doc' },
    h('h1', {}, 'Contact Androva'),
    h('p', {}, 'To ask about a property, open its page and contact the owner directly.'),
    CONTACT_EMAIL && h('p', {}, 'Email: ', h('a', { href: `mailto:${CONTACT_EMAIL}` }, CONTACT_EMAIL)),
    CONTACT_PHONE && h('p', {}, 'Phone: ', h('a', { href: `tel:${CONTACT_PHONE.replace(/[^\d+]/g, '')}` }, CONTACT_PHONE)),
    !has && h('p', { class: 'notice' }, 'Androva support contact details have not been published yet.')));
}

export const notFoundView = (root) => root.replaceChildren(
  emptyState('Page not found', 'The page you asked for does not exist.', h('a', { class: 'btn', href: '#/' }, 'Go to home')));

import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { dirname } from 'path';
import accountIcons from './src/routes/accounts/icons.json' with { type: 'json' };

// Installation: npm install --save-dev @iconify/utils @iconify/json
import { getIcons, minifyIconSet, stringToIcon } from '@iconify/utils';

const require = createRequire(import.meta.url);

// Icons to bundle, array
const iconsToBundle = [
  'mdi:bank-outline',
  'mdi:safe-square-outline',
  'mdi:cash-lock',
  'mdi:chart-line',
  'mdi:shield-check-outline',
  'mdi:sofa-outline',
  'mdi:hammer-wrench',
  'mdi:lightbulb-outline',
  'mdi:water-outline',
  'mdi:lightning-bolt-outline',
  'mdi:cellphone',
  'mdi:laptop',
  'mdi:television',
  'mdi:headphones',
  'mdi:controller-classic-outline',
  'mdi:bike',
  'mdi:bus',
  'mdi:train',
  'mdi:gas-station-outline',
  'mdi:compass-outline',
  'mdi:tent',
  'mdi:bag-suitcase-outline',
  'mdi:shopping-outline',
  'mdi:tshirt-crew-outline',
  'mdi:shoe-sneaker',
  'mdi:dumbbell',
  'mdi:soccer',
  'mdi:baby-carriage',
  'mdi:cat',
  'mdi:dog',
  'mdi:flower-outline',

  'mdi:piggy-bank-outline',
  'mdi:airplane',
  'mdi:home-outline',
  'mdi:food',
  'mdi:cart-outline',
  'mdi:car',
  'mdi:heart-outline',
  'mdi:gift-outline',
  'mdi:school-outline',
  'mdi:beach',
  'mdi:medical-bag',

  'mdi:drag',
  'mdi:sort',
  'mdi:moon-waning-crescent',
  'mdi:currency-usd',
  'ic:outline-currency-exchange',
  'mdi:repeat',
  'mdi:magnify',
  'mdi:circle-multiple-outline',
  'mdi:cash',
  'mdi:cash-multiple',
  'mdi:key-outline',
  'mdi:history',
  'mdi:bug-outline',
  'mdi:text-box-search-outline',
  'mdi:palette-outline',
  'mdi:circle-off-outline',
  'mdi:cancel',
  'mdi:camera-outline',
  'mdi:image-outline',
  'mdi:stop',
  'mdi:account',
  'mdi:account-outline',
  'mdi:account-cash-outline',
  'mdi:account-group',
  'ion:people',
  'ion:people-outline',
  'mdi:analytics',
  'mdi:add',
  'mdi:beta',
  'mdi:briefcase-outline',
  'mdi:check-circle-outline',
  'mdi:check',
  'mdi:chevron-left',
  'mdi:chevron-right',
  'mdi:close',
  'mdi:close-circle-outline',
  'mdi:credit-card-plus-outline',
  'mdi:credit-card-outline',
  'mdi:wallet-outline',
  'mdi:wallet-plus-outline',
  'mdi:crosshairs-gps',
  'mdi:cog-outline',
  'mdi:content-save-outline',
  'mdi:delete-outline',
  'mdi:dots-vertical',
  'mdi:eye-off-outline',
  'mdi:eye-lock-outline',
  'mdi:eye-outline',
  'mdi:filter',
  'mdi:folder-outline',
  'mdi:format-list-bulleted',
  'mdi:information-outline',
  'mdi:help',
  'mdi:login',
  'mdi:logout',
  'mdi:map-outline',
  'mdi:map-marker',
  'mdi:map-marker-outline',
  'mdi:open-in-new',
  'mdi:pencil',
  'mdi:plus',
  'mdi:shape-outline',
  'mdi:swap-horizontal',
  'mdi:swap-vertical',
  'mdi:translate',
];

writeIconBundle('src/lib/icons.ts', iconsToBundle);
writeIconBundle(
  'src/lib/accountIcons.ts',
  accountIcons.filter((icon) => !iconsToBundle.includes(icon)),
);

function writeIconBundle(target, icons) {
  const sortedIcons = organizeIconsList(icons);
  let output = "import { addCollection } from '@iconify/svelte';\n\n";

  for (const [prefix, names] of Object.entries(sortedIcons)) {
    const filename = require.resolve(`@iconify/json/json/${prefix}.json`);
    const iconSet = JSON.parse(readFileSync(filename, 'utf8'));
    const data = getIcons(iconSet, names, true);
    if (!data) {
      throw new Error(`Could not get icons for "${prefix}" icon set.`);
    }
    if (data.not_found?.length) {
      throw new Error(`Could not find icons in "${prefix}" icon set: ${data.not_found.join(', ')}`);
    }
    minifyIconSet(data);
    output += 'addCollection(' + JSON.stringify(data) + ');\n';
  }

  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, output, 'utf8');
  console.log(`Saved ${target} (${output.length} bytes)`);
}

/**
 * Sort icon names by prefix
 */
function organizeIconsList(icons) {
  const sorted = Object.create(null);
  icons.forEach((icon) => {
    const item = stringToIcon(icon);
    if (!item) {
      return;
    }

    const prefix = item.prefix;
    const prefixList = sorted[prefix] ? sorted[prefix] : (sorted[prefix] = []);

    const name = item.name;
    if (prefixList.indexOf(name) === -1) {
      prefixList.push(name);
    }
  });

  return sorted;
}

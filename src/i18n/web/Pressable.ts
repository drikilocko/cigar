/** Web: babel rewrites `import { Pressable } from 'react-native'` to react-native-web/dist/exports/Pressable — metro.config.js sends app code here: press animation (press-fx) + translated accessibility label. */
import { withTranslatedLabel } from '../auto-text';
import { Pressable } from '../../lib/press-fx';

export default withTranslatedLabel(Pressable);

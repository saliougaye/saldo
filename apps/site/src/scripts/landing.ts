/**
 * Spec 0.8c §08. The one script of the landing page. Each import is one behaviour, and each finds
 * its own elements, so a section that is absent costs nothing.
 *
 * The last line adds `js` to <html>. It tells the stylesheet that the behaviours run: only then one
 * pane of a group hides the others, a feature fragment stays in place, and a part waits for its
 * reveal. If the script does not load, or one import fails, the class is absent and all the content
 * shows.
 */
import './reveal';
import './tabs';
import './features';
import './notes';
import './pace';

document.documentElement.classList.add('js');
// The class changes the layout. The behaviours measure again on `resize`.
dispatchEvent(new Event('resize'));

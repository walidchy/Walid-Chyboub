// One transfer per map. No frame loop or message queue survives the bake.
import {bake} from './galaxy.js';

const plates=bake();
const far=plates.far.transferToImageBitmap();
const spiral=plates.spiral.transferToImageBitmap();
self.postMessage({far,spiral},[far,spiral]);
self.close();

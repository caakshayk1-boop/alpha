/* The screen coverage counter is family-shared code (@askakshay/data): one partition of the published screen,
   consumed by Alpha and Tripwire alike, so two surfaces can never publish splits of the same file that do not
   reconcile. This module only re-exports it under the name Tripwire's pages already use. */
export { screenCoverage, type ScreenCoverage } from '@askakshay/data';

// Where the server is. On the web the app and its server share one address; in the iPhone app the
// interface is inside the package, so requests, invitations and the legal pages need the full one.
import { Capacitor } from '@capacitor/core';

export const SITE = 'https://morethere-production.up.railway.app';
export const isNative = () => Boolean(Capacitor.isNativePlatform?.());
export const siteUrl = path => (isNative() ? SITE + path : path);
export const publicOrigin = () => (isNative() ? SITE : window.location.origin);

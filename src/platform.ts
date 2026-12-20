// Detecta em qual plataforma o app está rodando.
// web = navegador/PWA · desktop = Electron (Windows) · mobile = Capacitor (futuro APK)
interface DesktopBridge {
  isDesktop: true;
  clearImages: () => Promise<boolean>;
  openImagesFolder: () => Promise<string>;
  getVersion: () => Promise<string>;
  checkUpdate: () => Promise<UpdateResult>;
}

export interface UpdateResult {
  status: 'dev' | 'atualizado' | 'baixando' | 'pronta' | 'erro' | 'parado';
  version?: string | null;
  current?: string;
  message?: string | null;
}

declare global {
  interface Window {
    ygoDesktop?: DesktopBridge;
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}

export const desktop: DesktopBridge | undefined = typeof window !== 'undefined' ? window.ygoDesktop : undefined;

export type Platform = 'web' | 'desktop' | 'mobile';

export function platform(): Platform {
  if (desktop) return 'desktop';
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) return 'mobile';
  return 'web';
}

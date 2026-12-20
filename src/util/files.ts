function isMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** Salva um arquivo: no celular abre o "compartilhar"; no PC baixa para Downloads. */
export async function saveFile(name: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  if (isMobile() && 'canShare' in navigator) {
    const file = new File([blob], name, { type: mime });
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export async function readClipboard(): Promise<string | null> {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return null;
  }
}

export function readFileText(file: File): Promise<string> {
  return file.text();
}

export function safeFileName(name: string) {
  return name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'deck';
}

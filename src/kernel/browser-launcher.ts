import { spawn } from "node:child_process";

export interface BrowserLauncherOptions {
  /** Test/alternate handler; when set it replaces the OS browser launch. */
  openHandler?: (url: string) => Promise<boolean> | boolean;
  /** Environment checked for suppression; defaults to the live `process.env`. */
  env?: NodeJS.ProcessEnv;
  /** Platform deciding the launch command; defaults to `process.platform`. */
  platform?: NodeJS.Platform;
}

/**
 * Opens the local auth URL the native process asks for.
 *
 * Only a loopback `/auth/<hex>` URL is accepted, the configured handler or environment suppression
 * may replace the OS launch, and the launched browser is detached and unreferenced.
 */
export class BrowserLauncher {
  private readonly options: BrowserLauncherOptions;
  private readonly configuredEnv: NodeJS.ProcessEnv | undefined;
  private readonly platform: NodeJS.Platform;

  constructor(options: BrowserLauncherOptions = {}) {
    this.options = options;
    this.configuredEnv = options.env;
    this.platform = options.platform ?? process.platform;
  }

  async open(url: string): Promise<{ opened: boolean }> {
    if (!/^http:\/\/127\.0\.0\.1:\d+\/auth\/[0-9a-f]+$/i.test(url)) {
      throw new Error("refusing to open non-local auth URL");
    }
    if (this.options.openHandler) {
      return { opened: Boolean(await this.options.openHandler(url)) };
    }
    const env = this.configuredEnv ?? process.env;
    if (
      env["ABAP_ATLAS_NO_BROWSER"] === "1" ||
      env["CI"] !== undefined ||
      env["NODE_TEST_CONTEXT"] !== undefined
    ) {
      return { opened: false };
    }
    return { opened: this.launch(url) };
  }

  private launch(url: string): boolean {
    try {
      let command: string;
      let args: string[];
      if (this.platform === "win32") {
        command = "cmd.exe";
        args = ["/c", "start", "", url];
      } else if (this.platform === "darwin") {
        command = "open";
        args = [url];
      } else {
        command = "xdg-open";
        args = [url];
      }
      const browser = spawn(command, args, {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
      browser.on("error", () => undefined);
      browser.unref();
      return true;
    } catch {
      return false;
    }
  }
}

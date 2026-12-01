import {
  Param,
  Req,
  Res,
  VERSION_NEUTRAL,
  Version,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { AppService } from './app.service';
import {
  ApiController,
  ApiGet,
} from './decorators/api.decorator';
import { Public } from './decorators/public.decorator';
import { AppEnv } from './resources/env/app.env';

/** Safe SPA folder names under `ui/` (e.g. `hlu`, `hluwork`). */
const UI_APP_PATTERN = /^[a-z][a-z0-9-]*$/;

@ApiController({ code: 'APP' })
export class AppController {
  private readonly uiRootDirectory = resolve(AppEnv.CWD, 'ui');

  constructor(private readonly appService: AppService) {}

  @Public()
  @ApiGet({
    code: 'APP_ROOT',
    name: 'Redirect to UI',
    permission: null,
  })
  @Version(VERSION_NEUTRAL)
  getApp(@Res() response: Response) {
    return response.redirect(AppEnv.UI_BASE_URL);
  }

  /** Bare `/ui/{app}` → `/ui/{app}/` so relative asset URLs resolve under the base. */
  @Public()
  @ApiGet({
    code: 'APP_UI_ROOT',
    name: 'UI root redirect',
    args: 'ui/:app',
    permission: null,
  })
  @Version(VERSION_NEUTRAL)
  redirectUiRoot(
    @Param('app') app: string,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    if (!this.isUiApp(app)) {
      return response.status(404).end();
    }

    const pathOnly = request.originalUrl.split('?')[0] ?? '';
    if (pathOnly.endsWith('/')) {
      return this.sendUiFile(app, '', response);
    }
    return response.redirect(301, `/ui/${app}/`);
  }

  @Public()
  @ApiGet({
    code: 'APP_UI_ASSET',
    name: 'Serve UI asset',
    args: 'ui/:app/{*pathname}',
    permission: null,
  })
  @Version(VERSION_NEUTRAL)
  serveUi(
    @Param('app') app: string,
    @Param('pathname') pathname: string | string[] | undefined,
    @Res() response: Response,
  ) {
    if (!this.isUiApp(app)) {
      return response.status(404).end();
    }

    const relativePath = Array.isArray(pathname)
      ? pathname.filter(Boolean).join('/')
      : (pathname ?? '');

    return this.sendUiFile(app, relativePath, response);
  }

  @Public()
  @ApiGet({
    code: 'APP_VERSION',
    name: 'App version',
    args: 'version',
    permission: null,
  })
  @Version(VERSION_NEUTRAL)
  getVersion() {
    return this.appService.getVersion();
  }

  @Public()
  @ApiGet({
    code: 'APP_HEALTH',
    name: 'Health check',
    args: 'health',
    permission: null,
  })
  @Version(VERSION_NEUTRAL)
  getHealth() {
    return { status: 'ok' };
  }

  @Public()
  @ApiGet({
    code: 'APP_PING',
    name: 'Ping',
    args: 'ping',
    permission: null,
  })
  @Version(VERSION_NEUTRAL)
  ping() {
    return { status: 'pong', timestamp: Date.now() };
  }

  private isUiApp(app: string) {
    if (!UI_APP_PATTERN.test(app)) {
      return false;
    }
    const appDir = resolve(this.uiRootDirectory, app);
    return (
      existsSync(appDir) &&
      (appDir === this.uiRootDirectory ||
        appDir.startsWith(`${this.uiRootDirectory}${sep}`))
    );
  }

  private sendUiFile(
    app: string,
    relativePath: string,
    response: Response,
  ) {
    const appDirectory = resolve(this.uiRootDirectory, app);
    const requestedPath = resolve(appDirectory, relativePath);
    const isInsideAppDirectory =
      requestedPath === appDirectory ||
      requestedPath.startsWith(`${appDirectory}${sep}`);

    if (!isInsideAppDirectory) {
      return response.status(404).end();
    }

    const fallbackPath = join(appDirectory, 'index.html');
    if (!existsSync(fallbackPath)) {
      return response.status(404).end();
    }

    const filePath = relativePath ? requestedPath : fallbackPath;

    return response.sendFile(filePath, (error) => {
      if (error && filePath !== fallbackPath) {
        return response.sendFile(fallbackPath);
      }
    });
  }
}

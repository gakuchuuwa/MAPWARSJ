/// <reference types="vite/client" />

/** 立绘清单虚拟模块：构建/启动时由 vite.config.ts 的 portrait-manifest 插件
 *  扫描 public/assets 生成纯路径数组（`/assets/.../x.webp`），不打包图片字节。 */
declare module 'virtual:portrait-manifest' {
    const portraitPaths: string[];
    export default portraitPaths;
}

/** BGM 清单虚拟模块：构建/启动时由 vite.config.ts 的 bgm-manifest 插件
 *  自动扫描 public/bgm/<文化子目录>/*.aud 生成曲池与路径映射（跳过下划线开头的目录如 _paused/_short）。 */
declare module 'virtual:bgm-manifest' {
    export interface BgmManifest {
        pools: Record<string, string[]>;
        srcMap: Record<string, string>;
    }
    const bgmManifest: BgmManifest;
    export default bgmManifest;
}

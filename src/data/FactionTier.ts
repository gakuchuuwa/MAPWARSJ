/** 势力的旗是图案旗还是文字旗。旗形只看文化，见 FlagShapes.ts。 */
import { getFactionEmblemKey } from './FactionEmblems';
import { getFactionCultureAt } from './FactionCulture';
import { getCultureEmblemFile } from './CultureEmblems';
import { wantsCultureSymbol } from './FlagOneChar';

/** 该势力在场/乱斗时是否走符号旗（专属纹章，或按 wantsCultureSymbol 贴文化符号） */
export function usesSymbolFlag(factionId: string): boolean {
    if (!factionId || factionId === 'panjun' || factionId === 'panshu') return false;
    if (getFactionEmblemKey(factionId)) return true;
    const culture = getFactionCultureAt(factionId, undefined);
    if (!wantsCultureSymbol(factionId, culture)) return false;
    return !!getCultureEmblemFile(culture);
}

/** 势力的旗是图案旗还是文字旗。旗形只看文化，见 FlagShapes.ts。 */
import { SANDBOX_DISPLAY_NAMES } from './SandboxDisplayNames';
import { getFactionEmblemKey } from './FactionEmblems';
import { FACTIONS } from './factions';
import { getFactionCultureAt } from './FactionCulture';
import { getCultureEmblemFile } from './CultureEmblems';
import { toFlagText, wantsCultureSymbol } from './FlagOneChar';

let factionFullNameMap: Map<string, string> | null = null;
function getFactionName(factionId: string): string {
    if (!factionFullNameMap) {
        factionFullNameMap = new Map();
        for (const f of FACTIONS) {
            factionFullNameMap.set(f.id, f.name);
        }
    }
    return factionFullNameMap.get(factionId) ?? factionId;
}

/** 该势力在场/乱斗时是否走符号旗（专属纹章，或按 wantsCultureSymbol 贴文化符号） */
export function usesSymbolFlag(factionId: string): boolean {
    if (!factionId || factionId === 'panjun' || factionId === 'panshu') return false;
    if (getFactionEmblemKey(factionId)) return true;
    const fullName = getFactionName(factionId);
    const rawFlag = SANDBOX_DISPLAY_NAMES[factionId] ?? fullName;
    const rendered = rawFlag !== 'RANDOM' ? toFlagText(rawFlag, factionId) : rawFlag;
    const culture = getFactionCultureAt(factionId, undefined);
    if (!wantsCultureSymbol(factionId, fullName, rendered, culture)) return false;
    return !!getCultureEmblemFile(culture);
}

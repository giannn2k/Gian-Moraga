// standalone entry for fast sheet renders: ENTRY=src/sandboxes/stinkchars/entry.tsx COMP=StinkChars node scripts/stills.mjs ...
import React from "react";
import { Composition, registerRoot } from "remotion";
import { StinkChars, STINKCHARS_FRAMES } from "./index";
registerRoot(() => <Composition id="StinkChars" component={StinkChars} durationInFrames={STINKCHARS_FRAMES} fps={30} width={1920} height={1080} />);

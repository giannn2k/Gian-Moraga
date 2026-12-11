import React from "react";
import { Composition, registerRoot } from "remotion";
import { LighthouseShort, LIGHTHOUSE_FRAMES } from "../../videos/lighthouse_world/Lighthouse";
const Root: React.FC = () => <Composition id="LighthouseShort" component={LighthouseShort} durationInFrames={LIGHTHOUSE_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);

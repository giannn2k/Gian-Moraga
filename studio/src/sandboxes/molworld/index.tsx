import React from "react";
import { Composition, registerRoot } from "remotion";
import { MolWorldTest } from "./MolWorldTest";
const Root: React.FC = () => <Composition id="MolWorld" component={MolWorldTest} durationInFrames={300} fps={30} width={1080} height={1920} defaultProps={{ shot: "aerial" }} />;
registerRoot(Root);

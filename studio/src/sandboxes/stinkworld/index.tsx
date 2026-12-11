import React from "react";
import { Composition, registerRoot } from "remotion";
import { StinkWorldTest } from "./StinkWorldTest";
const Root: React.FC = () => <Composition id="StinkWorld" component={StinkWorldTest} durationInFrames={300} fps={30} width={1080} height={1920} defaultProps={{ set: "river", view: "low", f: 0 }} />;
registerRoot(Root);

import React from "react";
import { Composition } from "remotion";
import { LighthouseShort, LIGHTHOUSE_FRAMES } from "./videos/lighthouse/Lighthouse";
import { LookTest } from "./videos/looktest/LookTest";
import { Molasses, MOLASSES_FRAMES } from "./videos/molasses/Molasses";
import { StinkWorldTest } from "./sandboxes/stinkworld/StinkWorldTest";
import { StinkChars, STINKCHARS_FRAMES } from "./sandboxes/stinkchars";
import { NuggetChars, NUGGETCHARS_FRAMES } from "./sandboxes/nuggetchars";
import { FightChars, FIGHTCHARS_FRAMES } from "./sandboxes/fightchars";
import { Stink, STINK_FRAMES } from "./videos/stink/Stink";
import { Sticks, STICKS_FRAMES } from "./videos/sticks/Sticks";
import { Nugget, NUGGET_FRAMES } from "./videos/nugget/Nugget";
import { Fight, FIGHT_FRAMES } from "./videos/fight/Fight";

export const Root: React.FC = () => (<>
  <Composition id="LighthouseShort" component={LighthouseShort} durationInFrames={LIGHTHOUSE_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="LookTest" component={LookTest} durationInFrames={60} fps={30} width={1080} height={1920} />
  <Composition id="Molasses" component={Molasses} durationInFrames={MOLASSES_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="MolDraft" component={Molasses} durationInFrames={Math.ceil(MOLASSES_FRAMES / 2)} fps={15} width={1080} height={1920} defaultProps={{}} />
  <Composition id="Sticks" component={Sticks} durationInFrames={STICKS_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="Fight" component={Fight} durationInFrames={FIGHT_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="Nugget" component={Nugget} durationInFrames={NUGGET_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="Stink" component={Stink} durationInFrames={STINK_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="StinkDraft" component={Stink} durationInFrames={Math.ceil(STINK_FRAMES / 2)} fps={15} width={1080} height={1920} defaultProps={{}} />
  <Composition id="FightChars" component={FightChars} durationInFrames={FIGHTCHARS_FRAMES} fps={30} width={1920} height={1080} />
  <Composition id="NuggetChars" component={NuggetChars} durationInFrames={NUGGETCHARS_FRAMES} fps={30} width={1920} height={1080} />
  <Composition id="StinkChars" component={StinkChars} durationInFrames={STINKCHARS_FRAMES} fps={30} width={1920} height={1080} />
  <Composition id="StinkWorld" component={StinkWorldTest} durationInFrames={300} fps={30} width={1080} height={1920} defaultProps={{ set: "river", view: "low", light: "day" as const, f: 0 }} />
</>);

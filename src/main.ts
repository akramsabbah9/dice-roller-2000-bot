import { rootServer, RootBotStartState } from "@rootsdk/server-bot";
import { rollDice } from "./diceroll"; // TODO: remove this line when you no longer need the example code

async function onStarting(state: RootBotStartState) {
  rollDice();
}

(async () => {
  await rootServer.lifecycle.start(onStarting);
})();

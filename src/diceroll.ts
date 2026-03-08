// TODO: delete this example code if not needed

// Use "@rootsdk/server-bot" to import the Root API types
import {
  rootServer,
  MessageType,
  ChannelMessage,
  ChannelMessageEvent,
  ChannelMessageCreatedEvent,
  ChannelMessageCreateRequest,
  RootApiException,
} from "@rootsdk/server-bot";

// Initialize your Bot (set up your database, subscribe to community events, etc.)
export function rollDice(): void {
  // Example: subscribe to be notified when members post new messages to any channel your Bot can see
  rootServer.community.channelMessages.on(ChannelMessageEvent.ChannelMessageCreated, onMessage);
}

// process channel messages that start with "/r ", roll dice and send back the result
async function onMessage(evt: ChannelMessageCreatedEvent): Promise<void> {
  // Ignore Root System messages - they aren't of interest to the Bot, nor will they have any 'messageContent'
  if (evt.messageType === MessageType.System) return;

  const prefix: string = "/r ";

  // You receive all messages, only respond to ones that start with "/r "
  if (!evt.messageContent?.startsWith(prefix)) return;

  // Retrieve the incoming message text without the "/r " prefix
  const incomingText: string = evt.messageContent?.substring(prefix.length).trim();

  // check formatting, set error flag if bad format.
  var errFlag: boolean = false;
  const diceExp: string = '((\\d+d(100|20|10|8|6|4|3|2))|\\d+)'; // e.g. 200, 1d10
  const pattern: RegExp = RegExp(
    `^${diceExp}$`, 'i'
  );
  if (!pattern.test(incomingText)) errFlag = true;

  // Prepare the response - if error flag is tripped, return a message.
  if (!errFlag) return; // TODO remove later

  const createMessageRequest: ChannelMessageCreateRequest = { channelId: evt.channelId, content: "Incorrect dice roll format! " + "`"+ incomingText + "`", };

  try {
    // Send the response to the community
    const cm: ChannelMessage = await rootServer.community.channelMessages.create(createMessageRequest);
  } catch (xcpt: unknown) {
    // Handle Root-generated exceptions
    if (xcpt instanceof RootApiException) {
      // 'errorCode' tells you what went wrong.
      // E.g., perhaps your Bot doesn't have permission to create messages.
      console.error("RootApiException:", xcpt.errorCode);
    } else if (xcpt instanceof Error) {
      console.error("Unexpected error:", xcpt.message);
    } else {
      console.error("Unknown error:", xcpt);
    }
  }
}

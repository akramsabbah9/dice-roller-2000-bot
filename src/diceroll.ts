// Use "@rootsdk/server-bot" to import the Root API types
import {
  rootServer,
  MessageType,
  ChannelMessage,
  ChannelMessageEvent,
  ChannelMessageCreatedEvent,
  ChannelMessageCreateRequest,
  CommunityMember,
  CommunityMemberGetRequest,
  RootApiException,
  UserGuid,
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
  const nickname: string = await getMemberNickname(evt.userId);

  // parse message; if bad format return an error message. Otherwise handle the expression and return a value
  try {
    // parse incoming text and create output message
    const message = parseDiceRoll(evt.userId, nickname, incomingText);
    const createMessageRequest: ChannelMessageCreateRequest = { channelId: evt.channelId, content: message, };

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

async function getMemberNickname(userId: UserGuid): Promise<string> {
  const request: CommunityMemberGetRequest = { userId: userId };
  const member: CommunityMember = await rootServer.community.communityMembers.get(request);
  return member.nickname;
}

function validateMessage(msg: string): boolean {
  const nonNumberExp: string = '([^0-9]+ )*'; // e.g. 'athletics ', 'test + test + test '
  const rollExp: string = '(([0-9]*[1-9][0-9]*d(100|20|10|8|6|4|3|2))|\\d+)'; // e.g. 200, 1d10
  const opExp: string = ' *[\\+\\-\\*] *'; // a math operator surrounded by one or more spaces

  // const pattern: RegExp = RegExp(`^${nonNumberExp}${diceExp}$`, 'i');
  const pattern: RegExp = RegExp(`^${nonNumberExp}${rollExp}(${opExp}${rollExp})*$`, 'i');
  return pattern.test(msg);
}

function evaluateDiceExpression(msg: string): [string, string] {
  const opExp: string = ' *[\\+\\-\\*] *'; // a math operator surrounded by one or more spaces
  const diceExp: RegExp = RegExp('[0-9]*[1-9][0-9]*d(100|20|10|8|6|4|3|2)', 'i'); // e.g. 1D6, 1d100
  
  // replace all XdY dice expressions in message with the corresponding expression random(1, Y+1) + random(1, Y+1) + ...
  // except for d100 which will be random(0, 100) aka. 0 through 99
  const terms = msg.split(RegExp(`(${opExp})`, 'i'));
  const diceResults = [];

  for (let i: number = 0; i < terms.length; i++) {
    if (diceExp.test(terms[i])) {
      // split XdY into [X, Y]
      const [amount, dieValue] = terms[i].split('d').map(Number);
      let result: string = '(0';
      // for each die in the total amount, roll a new random number
      for (let j: number = 0; j < amount; j++) {
        const rollValue: number = Math.floor(Math.random() * dieValue + (dieValue === 100 ? 0 : 1));
        diceResults.push(rollValue);
        result += '+' + rollValue;
      }
      result += ')'
      terms[i] = result;
    }
  }

  const newMsg: string = terms.join('');
  const resultsStr: string = diceResults.map((i) => '`' + i + '`').join(', ')
  return [newMsg, resultsStr];
}

function parseDiceRoll(userId: UserGuid, nickname: string, msg: string): string {
  // return error message immediately if the msg is invalid.
  const errorMessage: string = "Incorrect dice roll format!  `"+ msg + "`\nFormat must be **/r [optional description with no numbers] dice expression**\nex: `/r athletics 1d20 + 7`";
  if (!validateMessage(msg)) return errorMessage;

  // split roll between description and roll expression
  try {
    const splitRoll = msg.split(/(^[^0-9]+)/i); // e.g. ['', 'athletics', '1d4 + 1']
    const rollExpression: string = splitRoll[splitRoll.length - 1];
    const rollDescription: string = splitRoll.length === 1 ? 'dice' : `for ${splitRoll[1].trim()}`

    const [parsedRollExpression, diceResultsString] = evaluateDiceExpression(rollExpression);
    // console.log(parsedRollExpression)

    const finalResult: number = eval(parsedRollExpression)
    return `[@${nickname}](root://user/${userId}) rolled ${rollDescription}:  \`${rollExpression}\`\nDice Results:  ${diceResultsString}\nTotal Result:  **${finalResult}**`;
  }
  catch (xcpt: unknown) {
    return `Dice Roller 2000 encountered an unexpected error when parsing input. Original input:  ${'`' + msg + '`'}`
  }
}

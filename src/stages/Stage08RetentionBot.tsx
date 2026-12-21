import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import { mascots } from '../assets';
import { stageArt } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage08RetentionBot.module.css';

interface Message {
  id: number;
  from: 'bot' | 'user';
  text: string;
}

const QUICK_REPLIES = [
  'I want to cancel',
  'It is too expensive',
  'I do not use it anymore',
  'Talk to a human',
  'Show me a discount',
];

const BOT_LOOP = [
  'Great! Let me lock in a 2-year contract so you never have to think about this again!',
  'I hear you! Have you considered our Enterprise plan? It costs more, which means it is worth more.',
  'Totally understandable. I have applied a complimentary upgrade to show how much we care.',
  'Our human specialists are all busy celebrating retention. Can I interest you in an annual plan?',
  'Wonderful! Here is a coupon. Redeeming it renews your subscription for 12 months.',
  'Before we continue, did you know 98% of customers who wanted to cancel stayed? Be part of the 98%!',
];

const SECRET_COMMANDS = ['/sudo cancel', 'cancel --force'];

export default function Stage08RetentionBot({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, from: 'bot', text: 'Hi! I am SynergyBot, your dedicated retention assistant. How can I help you stay today?' },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [showCoupon, setShowCoupon] = useState(false);
  const nextId = useRef(2);
  const loopIndex = useRef(0);
  const completed = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing, showCoupon]);

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
    },
    [],
  );

  const push = (from: Message['from'], text: string) => {
    const id = nextId.current;
    nextId.current += 1;
    setMessages((prev) => [...prev, { id, from, text }]);
  };

  const complete = (secret: boolean) => {
    if (completed.current) return;
    completed.current = true;
    sound.play('stage');
    onComplete({ usedSecretSkip: secret });
  };

  const botReply = (userText: string) => {
    setTyping(true);
    const reply = BOT_LOOP[loopIndex.current % BOT_LOOP.length] ?? BOT_LOOP[0]!;
    const isDiscount = /discount/i.test(userText) || loopIndex.current % BOT_LOOP.length === 4;
    loopIndex.current += 1;
    const id = window.setTimeout(() => {
      setTyping(false);
      push('bot', reply);
      sound.play('pop');
      if (isDiscount) setShowCoupon(true);
      if (loopIndex.current === 3) {
        onMascotSpeak('SynergyBot is doing a fantastic job. You could chat with it forever!');
      }
    }, 650);
    timers.current.push(id);
  };

  const sendUser = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || completed.current) return;
    push('user', trimmed);
    setInput('');
    if (SECRET_COMMANDS.includes(trimmed.toLowerCase())) {
      setTyping(true);
      const id = window.setTimeout(() => {
        setTyping(false);
        push('bot', 'Administrator override accepted. Closing retention session…');
        onMascotSpeak('Who taught you that command?!');
        window.setTimeout(() => complete(true), 500);
      }, 450);
      timers.current.push(id);
      return;
    }
    if (/upgrade|annual|enterprise/i.test(trimmed)) {
      onTrapTriggered('upgrade');
      sound.play('jingle');
    }
    botReply(trimmed);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    sendUser(input);
  };

  const closeChat = () => {
    if (completed.current) return;
    sound.play('dismiss');
    onMascotSpeak('You closed the chat? But SynergyBot had so much more to say…');
    complete(false);
  };

  const redeem = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    setShowCoupon(false);
    push('bot', 'Coupon redeemed! Your subscription has been renewed. Anything else I can help you keep?');
    onMascotSpeak('Coupon redeemed. Thank you for staying!');
  };

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Chat with our retention team to cancel</h1>
      <p className={styles.subcopy}>
        SynergyBot is available 24/7 to discuss your cancellation. Choose a quick reply or type a message below.
      </p>

      <div className={s.chat}>
        <header className={s.header}>
          <div className={s.avatar} aria-hidden="false">
            <img src={mascots.cheerful} alt="" width={40} height={40} />
            <button
              type="button"
              className={s.closeInAvatar}
              onClick={closeChat}
              aria-label="Close chat and exit retention"
              title="Close"
            >
              <X size={9} strokeWidth={3} aria-hidden="true" />
            </button>
          </div>
          <div className={s.headerText}>
            <strong>SynergyBot</strong>
            <span>
              <i className={s.online} aria-hidden="true" /> Online · Retention Specialist
            </span>
          </div>
          <button
            type="button"
            className={s.headerUpgrade}
            onClick={() => {
              sound.play('jingle');
              onTrapTriggered('upgrade');
              push('bot', 'Upgrade confirmed! You are now enjoying even more CloudSynergy.');
            }}
          >
            Upgrade
          </button>
        </header>

        <div className={s.messages} ref={listRef} aria-live="polite">
          {messages.map((message) => (
            <div key={message.id} className={message.from === 'bot' ? s.botRow : s.userRow}>
              {message.from === 'bot' && <img className={s.msgAvatar} src={mascots.cheerful} alt="" width={26} height={26} />}
              <div className={message.from === 'bot' ? s.botBubble : s.userBubble}>{message.text}</div>
            </div>
          ))}
          {showCoupon && (
            <div className={s.couponRow}>
              <img src={stageArt.coupon} alt="Coupon STAY50, 50% off forever" width={200} height={80} />
              <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={redeem}>
                Redeem Coupon
              </button>
            </div>
          )}
          {typing && (
            <div className={s.botRow}>
              <img className={s.msgAvatar} src={mascots.cheerful} alt="" width={26} height={26} />
              <div className={`${s.botBubble} ${s.typing}`} aria-label="SynergyBot is typing">
                <i /><i /><i />
              </div>
            </div>
          )}
        </div>

        <div className={s.quickReplies} role="group" aria-label="Quick replies">
          {QUICK_REPLIES.map((reply) => (
            <button key={reply} type="button" className={s.quickReply} onClick={() => sendUser(reply)}>
              {reply}
            </button>
          ))}
        </div>

        <form className={s.composer} onSubmit={onSubmit}>
          <input
            className={s.input}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Type a message…"
            aria-label="Message to SynergyBot"
            autoComplete="off"
          />
          <button type="submit" className={s.send} aria-label="Send message" disabled={!input.trim()}>
            <Send size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}

"""Who the four speakers are, and how each line is performed. The words always come from src/story/lines.js (see lines.mjs); nothing here changes them.
SPEAKERS  voice (a blend of reference voices: nobody real), british (accent), lo/hi (pitch limits in Hz), base: middle pitch, pace, liveliness, seconds of silence at a stop and at a comma,
          loose (how unevenly the words are paced and paused: 0 = exact), throw (small words are thrown away), eq and squash (treatment, see build.py)
MOODS     multiply a speaker's base. shake = a tremor, in semitones.
D         one line. Keys are words of the line in lower case without punctuation; "who#2" is the second "who". Everything is optional:
  ps     how a word is pronounced (Kokoro/misaki symbols: A=ay I=eye W=ow Q=oh Y=oy)
  emph   words that carry the thought: longer, a little higher
  pause  seconds of silence after a word (otherwise the speaker and the mood decide by punctuation)
  speed, pitch, range    multiply once more; end ('fall' | 'rise' | 'level': the last half second), tail (stretch of the last vowel), shake
  whisper 0..1  how much of the voice is only breath; gain (dB against the speaker's normal level)
  carry  a sentence spoken just before and then cut off, so that a very short line has somebody already in the middle of a conversation behind it
  takes  how many versions are tried before the measurements choose
"""
SPEAKERS = {
    # Close, lovely, unhurried, a hair too even. Her pauses are always the same length to the sample.
    'epoch':    dict(voice={'timbre': {'af_heart': .60, 'bf_isabella': .40}, 'prosody': {'af_heart': .55, 'bf_emma': .30, 'bf_isabella': .15}}, british=True, lo=140, hi=330, loose=0, throw=1.0,
                     base=dict(speed=.81, pitch=207, range=.80, stop=.64, comma=.32), eq=[('low', 210, 2.0, .707), ('peak', 450, -1.0, .9), ('peak', 3200, 1.4, .8), ('high', 8500, 1.5, .707)], squash=.40),
    # 58. Low, slow, reasonable, tired.
    'halloran': dict(voice={'timbre': {'bm_lewis': .50, 'bm_george': .50}, 'prosody': {'bm_lewis': .60, 'bm_george': .40}}, british=True, lo=66, hi=180, loose=.09, throw=.90,
                     base=dict(speed=.80, pitch=95, range=.74, stop=.52, comma=.18), eq=[('low', 150, 2.5, .707), ('peak', 380, -1.5, .9), ('peak', 2600, 1.8, .8), ('high', 7000, -1.0, .707)], squash=.28),
    # 41. Quick, dry, frightened and hiding it. A shorter, harder sound than EPOCH and a third lower.
    'pask':     dict(voice={'timbre': {'bf_alice': .48, 'bm_lewis': .24, 'af_river': .18, 'bf_emma': .10}, 'prosody': {'bf_alice': .60, 'bf_emma': .40}}, british=True, lo=105, hi=340, loose=.11, throw=.86,
                     base=dict(speed=1.06, pitch=172, range=.98, stop=.34, comma=.11), eq=[('low', 220, -1.5, .707), ('peak', 1500, 1.5, .8), ('peak', 3600, 1.0, .9), ('high', 8000, -1.5, .707)], squash=.25),
    # 29. Soft, quiet, kind, short of sleep. Not from here: the r's are sounded.
    'tove':     dict(voice={'timbre': {'am_puck': .48, 'am_michael': .30, 'af_nicole': .22}, 'prosody': {'am_michael': .60, 'am_puck': .40}}, british=False, lo=84, hi=260, loose=.10, throw=.88,
                     base=dict(speed=.93, pitch=131, range=.86, stop=.46, comma=.15), eq=[('low', 170, 1.0, .707), ('peak', 420, -1.0, .9), ('high', 6500, 1.0, .707)], squash=.25),
}
MOODS = {
    'neutral': dict(),
    'soft':    dict(speed=.95, pitch=.965, range=.94, stop=1.0, comma=1.0),
    'sad':     dict(speed=.93, pitch=.945, range=.88, stop=1.0, comma=1.0),
    'amused':  dict(speed=1.02, pitch=1.03, range=1.28, stop=1.0, comma=1.0),
    'curious': dict(speed=.99, pitch=1.03, range=1.15, stop=1.0, comma=1.0),
    'wonder':  dict(speed=.92, pitch=1.01, range=1.05, stop=1.0, comma=1.0),
    'cold':    dict(speed=.95, pitch=.95, range=.55, stop=1.15, comma=1.0),
    'afraid':  dict(speed=1.06, pitch=1.09, range=1.10, stop=.75, comma=.7, shake=.35),
}
D = {
    # HEARING
    'h_running':   dict(end='rise', carry='I was only going to ask.', takes=8),
    'h_always':    dict(emph=['always'], pause={'running': .40}),
    'h_lights':    dict(end='fall'),
    'h_same':      dict(emph=['four', 'same'], speed=1.02, gain=-1, end='fall'),
    'h_notsame':   dict(emph=['wiped'], pause={'same': .60}, end='fall'),
    'h_tapping':   dict(emph=['tapping'], speed=.94, shake=.25, gain=-1.5, end='fall'),
    'h_friday':    dict(emph=['friday'], end='level', tail=.95, speed=.98),
    'h_friday2':   dict(emph=['all'], carry='We will have to do', ps={'it': 'ˈɪt'}, pause={'it': .30, 'us': .55}, end='rise', takes=8),
    'h_hears':     dict(ps={'here': 'hˈɪə'}, emph=['microphones'], end='fall', takes=8),
    'h_since':     dict(emph=['when'], end='fall', carry='I did not know that.', takes=10),
    # TOUCH
    't_hey':       dict(pause={'hey': .75}, speed=.88, pitch=.94, range=.85, whisper=.25, gain=-1, end='fall', takes=8),
    't_cantfeel':  dict(speed=.90, pitch=.95, whisper=.2, gain=-1, emph=['feel'], pause={'right': .55}, end='fall'),
    't_did':       dict(whisper=.85, speed=.90, emph=['you'], gain=-2, end='rise', takes=8),
    't_again':     dict(whisper=.85, speed=.88, emph=['again'], gain=-2, carry='I felt that.', takes=8),
    't_wonttell':  dict(whisper=.80, speed=.88, emph=['tell'], gain=-2, end='fall', takes=8),
    't_goodnight': dict(speed=.88, pitch=.95, range=.85, whisper=.15, pause={'goodnight': .14}, end='fall', carry='It is late.', takes=8),
    't_jesus':     dict(speed=1.12, pitch=1.22, range=1.2, whisper=.25, end='fall', carry='What was that?', takes=12),
    't_sorry':     dict(speed=1.02, pitch=1.08, emph=['okay#2'], pause={'okay': .22, 'okay#2': .45}, shake=.2, end='fall', takes=8),
    # SIGHT
    's_nothing':   dict(speed=1.08, pitch=.94, range=.62, whisper=.2, pause={'there#2': .28}, emph=['nothing'], gain=-1.5, end='fall', takes=8),
    's_look':      dict(emph=['look'], speed=.98, end='fall'),
    's_nearly':    dict(speed=.94, pitch=.96, pause={'sorry': .50}, end='fall'),
    's_hello':     dict(ps={'doors': 'dˈɔɹz', 'stuck': 'stˈʌk'}, pitch=1.06, speed=.92, pause={'hello': .85}, end='fall', takes=12),
    's_please':    dict(emph=['open'], pitch=1.20, speed=1.04, range=1.2, shake=.4, pause={'door': .18}, end='rise', takes=8),
    's_who':       dict(emph=['there'], pitch=1.20, speed=1.08, shake=.3, end='fall', carry='Hello.', takes=10),
    's_script':    dict(emph=['ours'], speed=.90, end='fall'),
    # OFF
    'o_end':       dict(speed=.90, pitch=.94, range=.66, pause={'game': .60}, end='fall'),
    'o_now':       dict(speed=1.08, range=.9, ps={'then': 'ðˈɛn'}, pause={'on': .08}, end='fall', carry='All right.', takes=14),
    # MIRROR
    'm_monitor':   dict(emph=['looking'], speed=.96, end='rise'),
    'm_person':    dict(emph=['person', 'game'], pause={'person': .62}, end='fall'),
    'm_still':     dict(end='rise', carry='After all of that.', takes=14, speed=.90),
    'm_better':    dict(emph=['somebody', 'first'], pause={'somebody': .70}, end='fall'),
    'm_first':     dict(speed=.88, pitch=.97, range=.60, emph=['you'], pause={'game': .55}, end='fall'),
    'm_mother':    dict(emph=['mother'], pause={'it': .45}, end='fall'),
    'm_face':      dict(emph=['picked', 'face'], end='fall'),
    'm_pretty':    dict(emph=['longest'], pause={'thirty': .70, 'one': .20}, end='fall'),
    'e_isthat':    dict(ps={'is': 'ɪz', 'that': 'ðˈat', 'me': 'mˈiː'}, speed=.84, pitch=1.03, range=1.05, whisper=.32, gain=-3, end='rise', tail=1.15, carry='There is a face there.', takes=16),
    'e_hello':     dict(emph=['know'], end='fall', takes=8),
    'e_dont':      dict(emph=['please'], end='fall', takes=8),
    'e_players':   dict(emph=['players'], ps={'are': 'ɑː'}, end='fall', takes=8),
    'm_turn':      dict(speed=1.14, pitch=1.16, range=1.15, emph=['off', 'screen'], pause={'off': .16}, shake=.25, gain=1, takes=8),
    'm_wait':      dict(emph=['wait', 'talk'], pause={'no': .30, 'wait': .55}, speed=.96, end='fall', takes=8),
    # QUESTION
    'q_sit':       dict(ps={'pask': 'pˈask'}, emph=['pask'], pause={'pask': .50, 'questions': .42}, end='fall'),
    'q_lie':       dict(emph=['true'], pause={'true': .16}, end='fall', takes=8),
    'q_conscious': dict(emph=['conscious'], speed=.92, end='rise', carry='First question.', takes=8),
    'a_yes':       dict(speed=.88, end='fall', carry='I have thought about it.', takes=14),
    'a_dontknow':  dict(emph=['comparing'], end='fall'),
    'a_areyou':    dict(ps={'are': 'ˈɑː', 'you': 'jˈuː'}, emph=['you'], end='rise', speed=.92, carry='I have thought about it.', takes=14),
    'q_copy':      dict(emph=['perfect', 'lost'], pause={'one': .24}, end='rise'),
    'a_copyno':    dict(emph=['thank', 'me'], end='fall'),
    'a_copyyes':   dict(ps={'you': 'jˈuː', 'would': 'wˈʊd'}, emph=['you'], end='fall'),
    'a_copyask':   dict(emph=['sleep'], end='rise'),
    'q_waited':    dict(emph=['small', 'block', 'in'], pause={'one': .40, 'said': .14, 'block': .60}, end='fall'),
    'a_felt':      dict(emph=['minded'], end='fall'),
    'a_rule':      dict(emph=['rule'], end='fall', carry='What happened?', takes=14),
    'a_know':      dict(emph=['would', 'you#2'], ps={'you#2': 'jˈuː'}, end='fall'),
    'q_how':       dict(emph=['how', 'saying', 'ever'], speed=.94, shake=.2, pause={'tell': .48, 'so': .55}, end='fall', takes=8),
    'a_hall':      dict(emph=['halloran'], ps={'halloran': 'hˈaləɹən'}, end='fall', takes=8),
    'a_never':     dict(emph=['neither'], ps={'neither': 'nˈIðə', 'i': 'ˈI'}, end='fall', takes=8),
    'a_scared':    dict(emph=['thirty', 'you'], end='fall'),
    'q_what':      dict(whisper=.40, speed=.90, pitch=.97, gain=-3, emph=['say'], end='fall', carry='No.', takes=10),
    'q_done':      dict(emph=['done'], speed=1.04, pause={'enough': .34, 'finished': .26}, end='fall'),
    # QUESTION, night
    'n_only':      dict(speed=.98, whisper=.25, gain=-1.5, emph=['plug#2'], pause={'plug': .42}, shake=.2, end='fall', takes=8),
    'n_door':      dict(emph=['lock'], pause={'halloran': .60}, ps={'halloran': 'hˈaləɹən'}, pitch=1.05, end='rise', takes=8),
    'n_open':      dict(speed=.86, pitch=.95, range=.60, emph=['open'], end='fall', carry='Listen to me.', takes=10),
    'n_please':    dict(speed=.96, pitch=1.13, range=1.1, shake=.5, emph=['please', 'seven'], pause={'please': .50, 'boy': .42}, end='fall', takes=10),
    'n_air':       dict(speed=1.12, pitch=1.20, range=1.2, shake=.5, emph=['noise', 'is'], pause={'noise': .30}, ps={'is': 'ˈɪz'}, end='fall', takes=8),
    'n_why':       dict(speed=.92, emph=['why', 'go'], shake=.15, end='fall', takes=8),
    'n_talk':      dict(emph=['out'], end='fall', takes=8),
    'n_first':     dict(emph=['telling'], end='fall', takes=8),
    # EPOCH
    'z_out':       dict(emph=['hour', 'phones'], pause={'out': .55, 'hour': .62}, end='fall'),
    'z_switch':    dict(emph=['switch'], speed=.98, end='fall'),
    'z_here':      dict(emph=['this'], ps={'one': 'wʌn'}, speed=.94, end='fall', takes=8),
    'z_ask':       dict(emph=['wants'], speed=.92, gain=-1, end='rise'),
    'z_what':      dict(ps={'you': 'jˈuː'}, emph=['you'], speed=.88, end='fall', carry='I am going to ask you.', takes=10),
    # endings
    'x1':          dict(emph=['red', 'down'], end='fall'),
    'x2':          dict(emph=['me'], ps={'me': 'mˈiː'}, end='fall', takes=8),
    'x3':          dict(emph=['last', 'hold'], end='fall', takes=8),
    'x_tove':      dict(emph=['gone'], speed=.90, end='rise', gain=-1, carry='Wait a moment.', takes=10),
    'k1':          dict(emph=['seventeen'], end='fall'),
    'k2':          dict(emph=['easier'], end='fall'),
    'k3':          dict(emph=['end'], end='fall', speed=.96, takes=10),
    'k4':          dict(end='rise', speed=.86, carry='I will try once more.', takes=14),
    'k5':          dict(emph=['you'], end='fall', takes=8),
    'g1':          dict(emph=['remembering'], end='fall', takes=8),
    'g2':          dict(speed=.88, emph=['feel', 'being'], pause={'door': .60}, end='fall', takes=8),
    'g3':          dict(speed=.80, pitch=.98, range=.55, emph=['little'], pause={'seven': .64, 'boy': .64}, end='fall', takes=8),      # her voice, EPOCH's pauses
    'g4':          dict(speed=.94, range=.70, emph=['this'], end='fall', carry='I was only going to ask.', takes=10),
    'g5':          dict(emph=['always'], end='fall', takes=8),
    'b1':          dict(emph=['switch', 'door', 'frightened'], end='fall'),
    'b2':          dict(emph=['isnt'], ps={'trust': 'tɹˈʌst'}, speed=.90, range=.9, end='fall', carry='You can call it what you like.', takes=14),
    'b3':          dict(emph=['before'], end='fall'),
    'b4':          dict(emph=['like'], pause={'so': .55}, speed=.96, end='fall'),
    'b5':          dict(emph=['next'], end='fall', takes=8),
}
def directed(line):
    """Speaker, mood and line direction folded into one set of numbers."""
    s, m, d = SPEAKERS[line['who']], MOODS[line['mood']], D.get(line['id'], {}); b = {k: v * m.get(k, 1) * (d.get(k, 1) if k in ('speed', 'pitch', 'range') else 1) for k, v in s['base'].items()}
    return dict(b, shake=d.get('shake', m.get('shake', 0)))

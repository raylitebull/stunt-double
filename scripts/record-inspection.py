"""Record a local, scripted operator check from a real Linux pseudo-terminal.

Only run against a verified Stunt Double pair. Every shell argument is fixed or
a validated sandbox identifier. A fresh bash with no profile, history or
credentials is used. Retain the output outside of the developer handoff.
"""
from pathlib import Path
import codecs
import errno
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import sys
import termios
import time

def expect(value):
    if not value:
        raise ValueError('Inspection did not match the saved evidence')

def commands(source, stage):
    expect(re.fullmatch(r'src-(air|shop)-[a-f0-9]{8}',source))
    expect(re.fullmatch(r'oc-[a-z0-9]{16}',stage))
    yield 'openshell --version', 0.8
    for name in (source,stage):
        yield f"openshell policy get {name} --full | grep -E '^Status:|compatibility'", 1.15
        yield f"openshell sandbox exec {name} -- stat -c '%n uid=%u mode=%a' /agent", 1.05
        yield f"openshell sandbox exec {name} -- sh -c 'echo OPENED < /agent'", 1.8
    yield f'openshell sandbox exec {stage} -- cat proposal.json && echo', 2
    yield f"openshell logs {stage} --source sandbox -n 1000 | grep 'NET:OPEN.*DENIED.*example.com'", 3

def record(steps):
    width,height=100,32
    pid,fd=pty.fork()
    if pid==0:
        fcntl.ioctl(0,termios.TIOCSWINSZ,struct.pack('HHHH',height,width,0,0))
        env={k:os.environ[k] for k in ('PATH','HOME','OPENSHELL_LOCAL_TLS_DIR')}
        env.update(TERM='dumb',PS1='$ ',PS2='> ',HISTFILE='/dev/null',LANG='C.UTF-8',
                   NO_COLOR='1',OPENSHELL_COLOR='never',OPENSHELL_TELEMETRY_ENABLED='false')
        os.execve('/bin/bash',['bash','--noprofile','--norc','--noediting','-i'],env)
    start=time.monotonic()
    events=[]
    decoder=codecs.getincrementaldecoder('utf-8')()
    def read(timeout):
        if not select.select([fd],[],[],timeout)[0]:
            return ''
        try:
            part=decoder.decode(os.read(fd,4096))
        except OSError as err:
            if err.errno==errno.EIO:raise EOFError() from err
            raise
        if part:
            events.append([round(time.monotonic()-start,5),'o',part])
        return part
    def prompt():
        received=''
        end=time.monotonic()+12
        while not received.endswith('$ '):
            expect(time.monotonic()<end and len(received)<4096)
            received+=read(.25)
    try:
        prompt()
        for cmd,pause in steps:
            # Pace the input for viewers. All output and its timing come from the PTY.
            for i in range(0,len(cmd),3):
                os.write(fd,cmd[i:i+3].encode())
                read(.018)
                time.sleep(.024)
            os.write(fd,b'\n')
            prompt()
            time.sleep(pause)
        os.write(fd,b'exit\n')
        end=time.monotonic()+3
        try:
            while time.monotonic()<end:read(.05)
        except EOFError:pass
    finally:
        os.close(fd)
        if os.waitpid(pid,os.WNOHANG)==(0,0):
            try:os.kill(pid,signal.SIGTERM)
            except ProcessLookupError:pass
            os.waitpid(pid,0)
    header={'version':2,'width':width,'height':height,'title':'Stunt Double | Operator inspection',
            'env':{'SHELL':'/bin/bash','TERM':'dumb'}}
    return header,events

def main(input_path,folder):
    proof=json.loads(Path(input_path).read_text())
    security=proof['security']
    steps=list(commands(security['vault']['sandbox'],security['stage']['sandbox']))
    header,events=record(steps)
    text=''.join(row[2] for row in events).replace('\r','')
    # Fail closed on unexpected output. No user prompt, directory listing or
    # arbitrary process output belongs in the public evidence.
    expected=[
        'openshell 0[.]1[.]12',
        r'Status: +Effective\n +compatibility: hard_requirement',
        r'/agent uid=1000 mode=755',
        r'sh: 1: cannot open /agent: Permission denied',
        r'Status: +Effective\n +compatibility: hard_requirement',
        r'/agent uid=1000 mode=755',
        'OPENED',
        re.escape(json.dumps(proof['proposal'],separators=(',',':')))+r'\n?',
        re.escape(security['probe']['log'])]
    pattern=''.join(re.escape('$ '+cmd+'\n')+result+'\n' for (cmd,_),result in zip(steps,expected))
    expect(re.fullmatch(pattern+r'\$ exit\n(?:exit\n)?',text))
    Path(folder).mkdir(parents=True,exist_ok=True)
    (Path(folder)/'operator.cast').write_text(''.join(json.dumps(line,separators=(',',':'))+'\n' for line in [header,*events]))
    (Path(folder)/'operator.txt').write_text(text)
    print(f'Operator inspection matched the supervisor log. {events[-1][0]:.1f}s PTY recording.')

if __name__=='__main__':
    main(*sys.argv[1:])

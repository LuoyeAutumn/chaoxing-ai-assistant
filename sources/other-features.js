    const OTHER_FEATURES_KEY = 'cx_other_features';
    const otherFeatureManagers = new WeakMap();
    const otherFeaturePageShows = new WeakSet();
    function otherFeatureSettings() {
        const saved=get(OTHER_FEATURES_KEY,{});
        return {hidePlatformAi:saved?.hidePlatformAi===true,keepVideoPlaying:saved?.keepVideoPlaying===true,hideVideoWatermark:saved?.hideVideoWatermark===true,hideEndedCourses:saved?.hideEndedCourses===true};
    }
    function createManualVideoProtection(owner, options={}) {
        const clock=options.now||Date.now;
        const resumeMs=options.resumeMs??COURSE_RUN_LIMITS.resumeMs,maxResumes=options.maxResumes??COURSE_RUN_LIMITS.maxResumes;
        const progressSeconds=options.progressSeconds??COURSE_RUN_LIMITS.resumeProgressSeconds;
        let state=null,closed=false,status='播放视频后生效';
        const release=()=>{if(!state)return;state.release?.();state.cleanup();state=null;};
        const allowed=video=>{
            if(closed||courseRunActive(owner)||!video.isConnected||video.ended||video.error||video.seeking)return false;
            const tree=courseFrameTree(owner);
            if(tree.inaccessible.length||courseBlocker(tree.documents))return false;
            return true;
        };
        const bind=video=>{
            release();
            const local={video,manualPaused:false,intentUntil:-Infinity,attempts:0,lastAttemptAt:clock(),pending:false,blocked:false,
                progress:0,lastTime:Number(video.currentTime),lastAt:clock(),rate:Number(video.playbackRate)||1};
            state=local;
            const anchor=()=>{local.lastTime=Number(video.currentTime);local.lastAt=clock();local.rate=Number(video.playbackRate)||1;};
            const input=event=>{if(state===local&&courseVideoPauseInput(event,video)&&!video.paused&&!video.ended)local.intentUntil=clock()+COURSE_RUN_LIMITS.videoManualPauseIntentMs;};
            const pause=()=>{if(state===local){if(clock()<local.intentUntil)local.manualPaused=true;anchor();}};
            const playing=()=>{if(state===local){local.manualPaused=false;local.intentUntil=-Infinity;anchor();}};
            for(const name of ['pointerdown','click','keydown'])video.ownerDocument.addEventListener(name,input,true);
            video.addEventListener('pause',pause);video.addEventListener('playing',playing);
            video.addEventListener('seeking',anchor);video.addEventListener('seeked',anchor);
            local.cleanup=()=>{for(const name of ['pointerdown','click','keydown'])video.ownerDocument.removeEventListener(name,input,true);video.removeEventListener('pause',pause);video.removeEventListener('playing',playing);video.removeEventListener('seeking',anchor);video.removeEventListener('seeked',anchor);};
            local.release=backgroundPlaybackGuard?.activate({video,canProtect:()=>state===local&&!local.manualPaused&&!local.blocked&&allowed(video),onSuppressed:()=>{}});
        };
        const tick=()=>{
            if(closed)return;
            if(courseRunActive(owner)){release();status='自动刷课运行中，使用刷课播放保护';return;}
            const videos=courseFrameTree(owner).documents.flatMap(doc=>[...doc.querySelectorAll('video')]).filter(courseElementVisible);
            const playing=videos.filter(video=>!video.paused&&!video.ended);
            if(playing.length>1){release();status='多个视频同时播放，等待单个视频';return;}
            if(state&&(!videos.includes(state.video)||!state.video.isConnected||state.video.ended))release();
            if(playing.length===1&&state?.video!==playing[0])bind(playing[0]);
            if(!state){status='播放视频后生效';return;}
            const local=state,video=local.video,at=clock(),seconds=Number(video.currentTime),elapsed=Math.max(0,(at-local.lastAt)/1000);
            const delta=seconds-local.lastTime;
            const position=courseVideoPositionDecision({seconds:local.lastTime,at:local.lastAt,rate:local.rate},
                {seconds,at,rate:Number(video.playbackRate)||1,duration:Number(video.duration),seeking:video.seeking,readyState:video.readyState},courseVideoPlayedRanges(video),COURSE_RUN_LIMITS);
            if(!video.paused&&elapsed>0&&delta>0&&position.kind==='continuous')local.progress+=delta;
            local.lastTime=seconds;local.lastAt=at;local.rate=Number(video.playbackRate)||1;
            if(local.progress>=progressSeconds){local.attempts=0;local.blocked=false;local.progress=0;}
            if(!allowed(video)) {
                status='等待页面观看条件或人工处理';return;
            }
            if(local.manualPaused){status='已手动暂停，等待你继续播放';return;}
            if(!video.paused){status='视频播放保护中';return;}
            if(local.blocked){status='自动恢复已达上限，请手动播放';return;}
            if(local.pending||video.readyState<2||at-local.lastAttemptAt<resumeMs){status='等待恢复播放';return;}
            local.lastAttemptAt=at;local.attempts++;local.pending=true;
            if(local.attempts>=maxResumes)local.blocked=true;
            status=`正在恢复播放 ${local.attempts}/${maxResumes}`;
            try {
                Promise.resolve(video.play()).catch(error=>{if(state===local&&error?.name==='NotAllowedError')local.blocked=true;})
                    .finally(()=>{if(state===local)local.pending=false;});
            } catch(error){local.pending=false;if(error?.name==='NotAllowedError')local.blocked=true;}
        };
        return {tick,get status(){return status;},get activeVideo(){return state?.video||null;},close(){if(closed)return;closed=true;release();}};
    }
    const COURSE_VIDEO_DRAG_LIMIT_TEXT = /未完成任务点前无法拖动|完成任务点后即可拖动复习/;
    function createCourseVideoDragLimitWatcher(owner) {
        // 平台拒绝拖动时显示限制提示；每次出现都把当前视频回退 10 秒，连续出现则继续回退。
        const view=owner.defaultView,cooldownMs=800;
        let closed=false,lastRewindAt=-Infinity,timer=null,scheduled=false;
        const shown=new Set(),observers=new Map();
        const documents=()=>courseFrameTree(owner).documents;
        const messageNode=doc=>{
            for(const node of doc.querySelectorAll('[role="alert"],.layui-layer-content,.vjs-modal-dialog-content,.vjs-error-display,[class*="toast" i]')) {
                if(!courseElementVisible(node))continue;
                const text=clean(node.textContent);
                if(text.length<=240&&COURSE_VIDEO_DRAG_LIMIT_TEXT.test(text))return node;
            }
            // 播放器自带的提示层不一定带上述类型，单独核对播放器容器内的文字。
            for(const player of doc.querySelectorAll('.video-js,.prism-player,[data-video-player]')) {
                if(!courseElementVisible(player))continue;
                const text=clean(player.textContent);
                if(text.length<=4000&&COURSE_VIDEO_DRAG_LIMIT_TEXT.test(text))return player;
            }
            return null;
        };
        const targetVideo=doc=>{
            const visible=video=>video.isConnected&&!video.ended&&courseElementVisible(video);
            const local=[...doc.querySelectorAll('video')].filter(visible);
            if(local.length===1)return local[0];
            const videos=documents().flatMap(item=>[...item.querySelectorAll('video')]).filter(visible);
            const playing=videos.filter(video=>!video.paused);
            return playing.length===1?playing[0]:videos.length===1?videos[0]:null;
        };
        const rewind=doc=>{
            const at=Date.now();
            if(at-lastRewindAt<cooldownMs)return;
            const video=targetVideo(doc),seconds=Number(video?.currentTime);
            if(!video||!Number.isFinite(seconds))return;
            const target=Math.max(0,seconds-10);
            if(!(target<seconds))return;
            lastRewindAt=at;
            try {video.currentTime=target;} catch {}
        };
        const scan=()=>{
            if(closed)return;
            const docs=documents();
            // 没有视频的章节不做提示扫描，避免在文档、测验页反复查询。
            if(!docs.some(doc=>doc.querySelector('video'))){shown.clear();return;}
            const current=new Set();
            for(const doc of docs) {
                if(!doc.body||!messageNode(doc))continue;
                current.add(doc);
                if(!shown.has(doc))rewind(doc);
            }
            shown.clear();for(const doc of current)shown.add(doc);
        };
        const schedule=()=>{
            if(closed||scheduled)return;
            scheduled=true;
            view.setTimeout(()=>{scheduled=false;scan();},120);
        };
        const observe=doc=>{
            if(observers.has(doc))return;
            const observer=new view.MutationObserver(schedule);
            observer.observe(doc.documentElement,{subtree:true,childList:true,characterData:true});
            observers.set(doc,observer);
        };
        const refresh=()=>{for(const doc of documents())observe(doc);};
        refresh();scan();
        timer=view.setInterval(()=>{if(closed)return;refresh();scan();},700);
        return {scan,close(){if(closed)return;closed=true;if(timer!==null)view.clearInterval(timer);timer=null;
            for(const observer of observers.values())observer.disconnect();observers.clear();shown.clear();}};
    }
    function createEndedCourseFilter(doc) {
        if(!isCourseListFrameURL(pageURL(doc)))return null;
        const attribute='data-cx-ai-ended-course-hidden',managed=new Map();
        let observer=null,enabled=false;
        const restore=card=>{
            if(card.getAttribute(attribute)==='true') {
                const previous=managed.get(card);
                if(previous===null)card.removeAttribute(attribute);else card.setAttribute(attribute,previous);
            }
            managed.delete(card);
        };
        const refresh=()=>{
            const desired=new Set(),root=doc.getElementById('courselistArea');
            if(enabled&&isCourseListFrameURL(pageURL(doc))&&root) {
                // Ended cards may lack usable course links or the learnCourse class.
                for(const marker of root.querySelectorAll('.not-open-tip')) {
                    if(clean(marker.textContent).replace(/\s/g,'')!=='课程已结束'||marker.closest('template,[hidden],[aria-hidden="true"]'))continue;
                    const card=marker.closest('.course');
                    if(card&&root.contains(card))desired.add(card);
                }
            }
            for(const card of [...managed.keys()])if(!desired.has(card))restore(card);
            for(const card of desired) {
                if(!managed.has(card))managed.set(card,card.getAttribute(attribute));
                if(card.getAttribute(attribute)!=='true')card.setAttribute(attribute,'true');
            }
        };
        const apply=value=>{
            enabled=value===true;
            let style=doc.getElementById('cx-ai-ended-courses-style');
            if(enabled) {
                if(!style){style=doc.createElement('style');style.id='cx-ai-ended-courses-style';style.textContent=`#courselistArea .course[${attribute}="true"]{display:none!important}`;(doc.head||doc.documentElement).append(style);}
                if(!observer){observer=new doc.defaultView.MutationObserver(refresh);observer.observe(doc.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','id','href','hidden','aria-hidden']});}
            }else {observer?.disconnect();observer=null;style?.remove();}
            refresh();
        };
        return {apply,close(){apply(false);}};
    }
    function initOtherFeatures(doc=document) {
        const existing=otherFeatureManagers.get(doc);if(existing)return existing;
        const view=doc.defaultView,panels=new Set();let settings=otherFeatureSettings(),timer=null,protection=null,closed=false;
        const courseMenus=createCourseMenuManager(doc),defaultCourse=createPersonalCourseDefault(doc,{restored:otherFeaturePageShows.has(doc)});
        const endedCourses=createEndedCourseFilter(doc);
        const controlsPlayback=doc===document&&view.top===view.self&&isCourseStudyURL(view.location);
        const dragLimit=controlsPlayback?createCourseVideoDragLimitWatcher(doc):null;
        const render=()=>{
            for(const shadow of panels){if(!shadow.host.isConnected){panels.delete(shadow);continue;}
                shadow.getElementById('other-hide-platform-ai').checked=settings.hidePlatformAi;
                shadow.getElementById('other-hide-video-watermark').checked=settings.hideVideoWatermark;
                shadow.getElementById('other-hide-ended-courses').checked=settings.hideEndedCourses;
                shadow.getElementById('other-keep-video-playing').checked=settings.keepVideoPlaying;
                shadow.getElementById('other-video-status').textContent=settings.keepVideoPlaying?(protection?.status||'在课程页面播放视频后生效'):'按需开启';
            }
            courseMenus?.render();defaultCourse?.render();
        };
        const tick=()=>{protection?.tick();render();};
        const apply=()=>{
            if(closed)return;settings=otherFeatureSettings();
            endedCourses?.apply(settings.hideEndedCourses);
            let style=doc.getElementById('cx-ai-platform-widgets-style');
            if(!style){style=doc.createElement('style');style.id='cx-ai-platform-widgets-style';(doc.head||doc.documentElement)?.append(style);}
            // Confirmed CxRobotSdkJs roots; never hide a generic .resizer or our assistant host.
            style.textContent=settings.hidePlatformAi?'.cx-robot-wrapper,.cx-robot-side,.cx-robot-side-tips{display:none!important}':'';
            let videoPage=false;
            try {const url=new URL(doc.URL);videoPage=isCourseStudyOrigin(url.origin)&&url.pathname==='/ananas/modules/video/index.html';}catch{}
            let watermarkStyle=doc.getElementById('cx-ai-video-watermark-style');
            if(settings.hideVideoWatermark&&videoPage) {
                if(!watermarkStyle){watermarkStyle=doc.createElement('style');watermarkStyle.id='cx-ai-video-watermark-style';(doc.head||doc.documentElement)?.append(watermarkStyle);}
                // Only the observed video text overlay; keep player controls, subtitles and verification layers.
                watermarkStyle.textContent='#video.video-js > div.mask_div[id^="mask_div"]{display:none!important}';
            }else watermarkStyle?.remove();
            if(controlsPlayback&&settings.keepVideoPlaying&&!protection){protection=createManualVideoProtection(doc);timer=view.setInterval(tick,500);}
            if(!settings.keepVideoPlaying){if(timer!==null)view.clearInterval(timer);timer=null;protection?.close();protection=null;}
            tick();
        };
        const listener=typeof GM_addValueChangeListener==='function'?GM_addValueChangeListener(OTHER_FEATURES_KEY,apply):null;
        const close=()=>{if(closed)return;closed=true;if(timer!==null)view.clearInterval(timer);protection?.close();dragLimit?.close();
            courseMenus?.close();defaultCourse?.close();endedCourses?.close();
            if(listener!==null&&typeof GM_removeValueChangeListener==='function')GM_removeValueChangeListener(listener);
            if(controlsPlayback)doc.removeEventListener('resume',tick);
            doc.removeEventListener('cx-ai-course-update',tick);view.removeEventListener('pagehide',close);panels.clear();otherFeatureManagers.delete(doc);};
        const manager={apply,close,render,bind(shadow){panels.add(shadow);courseMenus?.bind(shadow);defaultCourse?.bind(shadow);render();}};
        otherFeatureManagers.set(doc,manager);doc.addEventListener('cx-ai-course-update',tick);view.addEventListener('pagehide',close,{once:true});
        if(controlsPlayback)doc.addEventListener('resume',tick);
        if(doc===document&&!otherFeaturePageShows.has(doc)){otherFeaturePageShows.add(doc);view.addEventListener('pageshow',()=>{
            const current=initOtherFeatures(doc);if(panelView?.sourceDoc===doc&&panelView.host.isConnected)current.bind(panelView.shadow);
        });}
        apply();return manager;
    }
    function initOtherFeatureControls(shadow,doc) {
        const manager=initOtherFeatures(doc);manager.bind(shadow);
        if(panelView?.shadow===shadow)panelView.renderOtherFeatureControls=()=>otherFeatureManagers.get(doc)?.render();
        for(const [id,field] of [['other-hide-platform-ai','hidePlatformAi'],['other-keep-video-playing','keepVideoPlaying'],['other-hide-video-watermark','hideVideoWatermark'],['other-hide-ended-courses','hideEndedCourses']]) {
            const control=shadow.getElementById(id);
            control.addEventListener('change',event=>{
                if(!trustedAssistantActivation(event,control,'change')){initOtherFeatures(doc).apply();return;}
                set(OTHER_FEATURES_KEY,{...otherFeatureSettings(),[field]:control.checked});initOtherFeatures(doc).apply();
            });
        }
    }

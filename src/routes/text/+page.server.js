import { error } from '@sveltejs/kit';
import { formatISO, sub } from 'date-fns';

// noinspection JSUnusedGlobalSymbols
export const load = async ({ params }) => {
	const loadStart = performance.now();
	const {
		announcements: { TrainAnnouncement, INFO },
		fetchMs,
		parseMs
	} = await fetchAnnouncements(params);
	const totalMs = roundMs(performance.now() - loadStart);

	return {
		sseUrl: INFO?.SSEURL,
		TrainAnnouncement,
		performance: { totalMs, fetchMs, parseMs }
	};
};

async function fetchAnnouncements() {
	console.time('fetch-text');
	const fetchStart = performance.now();
	const r = await fetch('https://api.trafikinfo.trafikverket.se/v2/data.json', {
		method: 'POST',
		body: getBody(),
		headers: {
			'Content-Type': 'application/xml',
			Accept: 'application/json'
		}
	});
	const fetchMs = roundMs(performance.now() - fetchStart);
	console.timeEnd('fetch-text');
	if (!r.ok) {
		console.log(await r.text());
		throw error(r.status, r.statusText);
	}

	const parseStart = performance.now();
	const { RESPONSE } = await r.json();
	const parseMs = roundMs(performance.now() - parseStart);
	const [announcements] = RESPONSE.RESULT;
	return { announcements, fetchMs, parseMs };
}

function roundMs(ms) {
	return Math.round(ms * 100) / 100;
}

function getBody() {
	const now = Date.now();
	const since = formatISO(sub(now, { minutes: 24 }));
	return `
        <REQUEST>
            <LOGIN authenticationkey='${process.env.TRAFIKVERKET_API_KEY}'/>
            <QUERY sseurl='true' objecttype='TrainAnnouncement' orderby='TimeAtLocationWithSeconds' schemaversion='1.6'>
                <FILTER>
               	    <LIKE name='AdvertisedTrainIdent' value='/^(?:2[2-9]\\d\\d|12[89]\\d\\d|52[2-7]\\d\\d)$/' />
                    <GT name='TimeAtLocation' value='${since}'/>
                    <IN name='LocationSignature' value='Mr,Rs,Bvr,Upv,R,Nvk,Hgv,Sol,Hel,Udl,So,Tmö,Sod,Sci,Sst,Åbe,Äs,Sta,Hu,Flb,Tul,Tu,Rön,Öte,Söd,Bra,Skby,Uts,Södy,Gau,Dån,Bål,Bro,Kän,Khä,Jkb,Bkb,Spå,Sub,Fas,Tåd,Skg,Vga,Hnd,Jbo,Vhe,Tot,Brny,Duo,Huv,Hön'/>
                </FILTER>
                <INCLUDE>ActivityType</INCLUDE>
                <INCLUDE>AdvertisedTrainIdent</INCLUDE>
                <INCLUDE>AdvertisedTimeAtLocation</INCLUDE>
                <INCLUDE>LocationSignature</INCLUDE>
                <INCLUDE>ProductInformation</INCLUDE>
                <INCLUDE>TimeAtLocation</INCLUDE>
                <INCLUDE>TimeAtLocationWithSeconds</INCLUDE>
                <INCLUDE>ToLocation</INCLUDE>
            </QUERY>
        </REQUEST>`;
}

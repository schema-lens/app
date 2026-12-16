import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Challenge } from 'altcha/lib';
import { map, Observable } from 'rxjs';
import { NO_AUTHORIZATION } from '../../../core/interceptors/jwt.interceptor';
import { CaptchaChallenge } from './captcha-challenge.model';

@Injectable({
  providedIn: 'root',
})
export class CaptchaHttpClientService {

  private httpClient = inject(HttpClient);

  getChallenge(): Observable<CaptchaChallenge> {
    const context = new HttpContext();
    context.set(NO_AUTHORIZATION, true);

    return this.httpClient.get<Challenge>('/captcha', { context, observe: 'response' }).pipe(
      map(({ body: challenge, headers }) => {
        if (!challenge) {
          throw Error('Response does not contain a CAPTCHA challenge!');
        }

        const serverTime = Date.parse(headers.get('Date') ?? '') || Date.now();
        return { challenge, serverTime };
      }),
    );
  }

}

import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CaptchaChallenge } from './captcha-challenge.model';
import { CaptchaHttpClientService } from './captcha-http-client.service';

@Injectable({
  providedIn: 'root',
})
export class CaptchaService {

  private captchaHttpClient = inject(CaptchaHttpClientService);

  getChallenge(): Observable<CaptchaChallenge> {
    return this.captchaHttpClient.getChallenge();
  }

}
